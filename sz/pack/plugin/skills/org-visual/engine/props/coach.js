// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/coach.js: an 1880s WOODEN PASSENGER COACH with PASSENGERS: open end platforms with railings and steps, a clerestory roof, 8 arched windows on each side,
// benches inside, glossy lacquer, gold lettering on a name board and on the lower band. The passengers are characters of the pack rig (cast/figure.js) in variants of the
// pack costumes (cast/costumes.js), seated on the benches by the windows, with faces and moods (happy, cheering, bored, thrown forward when braking …).
// Clean PBR 3D (kit/mat.js), small bevels, no outlines. Units: metres. Local frame as props/car.js: +X forward, +Y up, y = 0 = top of the rail, coach centre at x = 0, track centre z = 0.
//   const C = await build(ctx, { livery = 'hill' | 'flat', text, seed = 1, parent, wheel })  → { group, dims, anchors, set, pax, people(t, o) }
//       livery 'hill' = green with a cream window band, 'flat' = red; text replaces the livery's name ('HILLTOP LINE' / 'FLAT LINE', fictional); seed picks who sits where.
//   C.set({ wheel })   wheel turn (same value as props/loco.js: distance / 0.8)
//   C.people(t, { fill = 1, mood = 'calm', look, cam })   call once per frame AFTER the camera is set (the figures are drawn from the camera).
//       fill 0–1 = share of occupied seats (which ones is fixed by the seed); mood = a mood name or a function (i, t, p) → mood or expression name, or null = empty seat;
//       look = world point the heads turn to (default: the camera); cam = camera position (default ctx.camera.position).
//       Moods: happy, cheer (waving), bored, brake (thrown forward, scared), angry, sad, stunned, calm. Every face blinks; all is a pure function of t.
//       The figures live in ctx.scene (world space); they hide when the coach or one of its parents is hidden.
//   dims: L (over the couplers), bodyL, W, floorY, roofTop; anchors (local): couplerF, couplerR, roofTop. pax = [{ fig, def, s (side ±1), i (window), k }].
// Exports: LIVERY, PAX (the passenger defs: variants of TYCOON, SHOWMAN, NURSE, ENGINEER, OLD, STOKER, MAYOR, CAPTAIN), MOODS.
// demo(ctx): sheet of the green coach with passengers (world/showcase.js) on a straight track; a red coach stands 13 m ahead of it for the extra views. t = 0–3 sheet angles (state hill),
//   4–6 light strip (yard, grey, moon); 7 both coaches from the front three-quarter (hill), 8 red coach windows close (happy), 9 green coach nearly empty (bored),
//   10 red coach while braking, 11 cheering passengers from afar, 12 red coach at night with lit lamps (moon).
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
import * as R6 from '../cast/figure.js';
import * as A from '../cast/acting.js';
import { TYCOON, SHOWMAN, NURSE, ENGINEER, OLD, STOKER, MAYOR, CAPTAIN, exOf } from '../cast/costumes.js';
const { THREE, G } = M;
const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const BL = 9.6, HL = BL / 2, BW = 2.78, HW = BW / 2, FLOOR = 1.26, SILL = 2.02, WTOP = 2.98, WALLT = 3.42, PLAT = .86, CY = .92, NW = 8, WW = .72;   // body, floor, sill, window top, wall top, platform, coupler y, windows
const WX = i => -HL + .8 + i * ((BL - 1.6) / (NW - 1)), TRKX = 3.25, AXB = .7, RW = .42, ZW = L.GAUGE / 2 + .0425;
export const LIVERY = { hill: { body: '#1f8a52', band: '#f1e6c6', trim: '#17633c', text: 'HILLTOP LINE', roof: '#2c3a34', cream: true }, flat: { body: '#b3222f', band: '#f1e6c6', trim: '#7d1722', text: 'FLAT LINE', roof: '#3a2a2c' } };

// ── gold leaf lettering (light top, rich middle, light band, dark bottom) with a dark outline and a block shadow, on a transparent canvas ──
const GOLD = [[0, '#fff6d2'], [.42, '#e0ad44'], [.56, '#fbe7a6'], [.7, '#c08a2c'], [1, '#7c5212']];
function goldTex(text, W = 4096, H = 192, sp = 28) { const cv = Lt.canvas(W, H), c = cv.getContext('2d');
  Lt.type(c, text, W / 2, H / 2, { size: H * .62, maxW: W * .94, sp, fill: GOLD, line: '#2a1a06', lw: .05, block: { col: 'rgba(16,8,0,.8)', n: 3, dx: .01, dy: .014 }, drop: .35, sheen: .12 }); return Lt.tex(cv); }

// ── passengers: variants of the pack characters (costume, headwear and face from cast/costumes.js; a few hats and two dresses redrawn) ──
const OUT = '#1d1722';
const dot = (B, ph, v, r, col) => B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = r * .3; c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke(); });
const dress = (col, colD, trim) => B => { B.band(0, 1, col); B.hline(.4, .022, colD); for (let i = 0; i < 7; i++) B.vline(-1.1 + i * .37, 0, .38, .008, colD);   // skirt pleats
  B.poly([[0, .82], [.42, 1], [-.42, 1]], trim, colD, .006); for (const v of [.5, .6, .7]) dot(B, 0, v, .016, trim); };                                   // lace collar, buttons
const hatOf = (o) => ({ e0: .6, h: .42, r0: .8, r1: .72, dome: .5, tilt: -.08, k: .2, ...o });
export const PAX = [
  { ...TYCOON, name: 'pax_tophat' },
  { ...TYCOON, name: 'pax_bowler', hat: hatOf({ e0: .62, h: .5, r0: .82, r1: .74, dome: .62, brim: 1.14, col: '#2e2a27', colD: '#141210', colL: '#5a524c', tilt: .1, brimLine: 'rgba(0,0,0,.4)' }) },
  { ...SHOWMAN, name: 'pax_boater' },
  { ...NURSE, name: 'pax_lady_plum', base: '#8f4a6a', costume: dress('#8f4a6a', '#5e2c44', '#f3ead6'), face: undefined,
    hat: hatOf({ e0: .56, h: .3, r0: .8, r1: .74, dome: .45, brim: 1.5, col: '#7a2f4a', colD: '#4e1a30', colL: '#a85476', band: '#f0d9a0', bandH: .16, tilt: -.16 }) },
  { ...ENGINEER, name: 'pax_clerk' },
  { ...OLD, name: 'pax_driver' },
  { ...NURSE, name: 'pax_lady_blue', base: '#4a6a8a', costume: dress('#4a6a8a', '#2e4660', '#f4f1e8'),
    hat: hatOf({ e0: .5, h: .32, r0: .98, r1: .9, dome: .7, col: '#e6d9b8', colD: '#b8a780', colL: '#fbf3dc', band: '#c8323a', bandH: .12, tilt: .06 }) },
  { ...STOKER, name: 'pax_sailor' },
  { ...MAYOR, name: 'pax_bald' },
  { ...CAPTAIN, name: 'pax_captain' } ];
for (const d of PAX) if (d.hat) d.hat = { ...d.hat };   // own hat object per variant (decorations of the pack hats read their own def's hat)
// moods → expression names of the rig (cast/figure.js EX), picked per passenger and changing every 1.3–2.3 s
export const MOODS = { happy: ['smile', 'laugh', 'smile', 'calm', 'laugh', 'grin'], cheer: ['grin', 'laugh', 'grin', 'smile'], bored: ['deadpan', 'tired', 'deadpan', 'calm'],
  brake: ['scared', 'strain', 'surprise', 'scared'], angry: ['angry', 'deadpan', 'angry', 'yell'], sad: ['worry', 'tired', 'worry', 'worry'], stunned: ['surprise', 'surprise', 'scared', 'surprise'],
  calm: ['calm', 'smile', 'calm', 'deadpan'] };

export async function build(ctx, o = {}) {
  await Lt.ready();
  const lv = LIVERY[o.livery || 'hill'], seed = o.seed ?? 1, group = new THREE.Group(); group.name = 'coach';
  const body = M.paint(lv.body, { rough: .26, coat: 1 }), cream = M.paint(lv.band, { rough: .35, coat: .7 }), roofM = M.paint(lv.roof, { rough: .6, coat: .25 }), wood = M.timber('#7a5634'), dark = M.paint('#17181c', { rough: .45, coat: .35 }), iron = M.iron(.55), steel = M.steel(), brass = M.brass(.22);
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; }, box = (w, h, d, x, y, z, mat, r = .012) => add(G.rbox(w, h, d, r).translate(x, y, z), mat);
  // ── side walls with arched windows (one board with openings), end walls with doors ──
  { const sh = new THREE.Shape(); sh.moveTo(-HL, FLOOR - .1); sh.lineTo(HL, FLOOR - .1); sh.lineTo(HL, WALLT); sh.lineTo(-HL, WALLT); sh.closePath();
    for (let i = 0; i < NW; i++) { const x = WX(i), h = new THREE.Path(), r = WW / 2; h.moveTo(x - r, SILL); h.lineTo(x + r, SILL); h.lineTo(x + r, WTOP - r); h.absarc(x, WTOP - r, r, 0, PI, false); h.lineTo(x - r, SILL); sh.holes.push(h); }
    const wg = new THREE.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false, curveSegments: 10 }); for (const s of [-1, 1]) add(wg.clone().translate(0, 0, s > 0 ? HW - .06 : -HW), body);
    for (const s of [-1, 1]) { box(BL + .02, .05, .03, 0, SILL - .05, s * (HW + .012), cream, .004); box(BL + .02, .03, .02, 0, FLOOR + .2, s * (HW + .008), brass, .004); box(BL + .04, .16, .05, 0, FLOOR - .14, s * (HW - .02), dark); }
    for (const s of [-1, 1]) { box(.06, WALLT - FLOOR + .1, BW, s * (HL - .03), (WALLT + FLOOR - .1) / 2, 0, body); box(.03, 1.95, .74, s * (HL + .005), FLOOR + 1.0, 0, wood, .01); box(.02, .6, .44, s * (HL + .022), FLOOR + 1.52, 0, dark, .01); const kn = add(new THREE.SphereGeometry(.035, 10, 8).translate(s * (HL + .04), FLOOR + 1.0, .26), brass); kn.castShadow = false; } }
  // ── wall panelling: pilasters between the windows, a gold line over the windows; the cream livery adds a cream band around the windows ──
  { const trim = M.paint(lv.trim, { rough: .3, coat: 1 }), dx = (BL - 1.6) / (NW - 1); for (const s of [-1, 1]) { for (let i = 0; i <= NW; i++) box(.05, WALLT - FLOOR - .1, .02, WX(0) - dx / 2 + i * dx, (WALLT + FLOOR) / 2 + .02, s * (HW + .008), trim, .006);
      box(BL + .02, .025, .016, 0, WTOP + .1, s * (HW + .01), brass, .004);
      if (lv.cream) for (let i = 0; i <= NW; i++) { const x0 = i === 0 ? -HL : WX(i - 1) + WW / 2 + .03, x1 = i === NW ? HL : WX(i) - WW / 2 - .03; box(x1 - x0, WTOP - SILL + .14, .014, (x0 + x1) / 2, (SILL + WTOP) / 2 + .03, s * (HW + .004), cream, .004); } } }
  // ── varnished wooden window frames, warm panelling inside, cream curtains ──
  { const frm = [], r = WW / 2, T = .055; for (let i = 0; i < NW; i++) { const x = WX(i), o = new THREE.Shape(), h = new THREE.Path(); o.moveTo(x - r - T, SILL - T); o.lineTo(x + r + T, SILL - T); o.lineTo(x + r + T, WTOP - r); o.absarc(x, WTOP - r, r + T, 0, PI, false); o.lineTo(x - r - T, SILL - T);
      h.moveTo(x - r, SILL); h.lineTo(x + r, SILL); h.lineTo(x + r, WTOP - r); h.absarc(x, WTOP - r, r, 0, PI, false); h.lineTo(x - r, SILL); o.holes.push(h); frm.push(new THREE.ExtrudeGeometry(o, { depth: .045, bevelEnabled: false, curveSegments: 10 })); }
    const fg = G.merge(frm), varn = M.timber('#b0763a'); for (const s of [-1, 1]) { add(fg.clone().translate(0, 0, s > 0 ? HW - .012 : -HW - .033), varn); box(BL - .1, .05, .09, 0, SILL - .03, s * (HW + .03), varn, .01); }
    const lin = new THREE.Shape(); lin.moveTo(-HL + .07, FLOOR); lin.lineTo(HL - .07, FLOOR); lin.lineTo(HL - .07, WALLT - .02); lin.lineTo(-HL + .07, WALLT - .02); lin.closePath();
    for (let i = 0; i < NW; i++) { const x = WX(i), h = new THREE.Path(); h.moveTo(x - r, SILL); h.lineTo(x + r, SILL); h.lineTo(x + r, WTOP - r); h.absarc(x, WTOP - r, r, 0, PI, false); h.lineTo(x - r, SILL); lin.holes.push(h); }
    const lg = new THREE.ExtrudeGeometry(lin, { depth: .02, bevelEnabled: false, curveSegments: 8 }), warm = M.timber('#b9864a'); for (const s of [-1, 1]) add(lg.clone().translate(0, 0, s > 0 ? HW - .085 : -HW + .065), warm, false);
    box(BL - .14, .03, BW - .2, 0, WALLT - .03, 0, cream, .005);
    const cur = new THREE.MeshStandardMaterial({ color: '#f0e2b8', roughness: .9, side: THREE.DoubleSide }); for (const s of [-1, 1]) for (let i = 0; i < NW; i++) for (const e of [-1, 1]) { const m = add(new THREE.PlaneGeometry(.17, .78), cur, false); m.position.set(WX(i) + e * (r - .07), SILL + .52, s * (HW - .1)); m.rotation.y = s > 0 ? 0 : PI; } }
  // ── lettering: name board over the windows and the big gold name on the lower band ──
  { const t = goldTex(o.text || lv.text), mt = new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, roughness: .4, metalness: .25, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [-1, 1]) { const m = add(new THREE.PlaneGeometry(6.2, .29), mt, false); m.position.set(0, WALLT - .2, s * (HW + .004)); m.rotation.y = s > 0 ? 0 : PI;
      const b = add(new THREE.PlaneGeometry(7.6, .355), mt, false); b.position.set(0, FLOOR + .5, s * (HW + .004)); b.rotation.y = s > 0 ? 0 : PI; } }
  // ── roof: an arc over the whole length including the platforms, clerestory with a row of small windows ──
  { const RH = HW + .14, rise = .26, N = 12, sp = new THREE.Shape(), ry = z => WALLT + .03 + rise * (1 - (z / RH) ** 2); sp.moveTo(-RH, ry(-RH)); for (let i = 1; i <= N; i++) { const z = -RH + i * 2 * RH / N; sp.lineTo(z, ry(z)); } for (let i = N; i >= 0; i--) { const z = -RH + i * 2 * RH / N; sp.lineTo(z, ry(z) - .05); }
    const rg = new THREE.ExtrudeGeometry(sp, { depth: BL + 2 * PLAT + .2, bevelEnabled: false }); rg.rotateY(PI / 2).translate(-(HL + PLAT + .1), 0, 0); add(rg, roofM);
    const cw = .66, cy0 = WALLT + rise - .02, ch = .3; box(BL - .5, ch, cw * 2, 0, cy0 + ch / 2, 0, body, .02); box(BL - .2, .06, cw * 2 + .22, 0, cy0 + ch + .03, 0, roofM, .025);
    const gl = M.paint('#2a3a44', { rough: .1, coat: 1 }); for (const s of [-1, 1]) for (let i = 0; i < 14; i++) box(.42, .15, .012, -HL + .8 + i * ((BL - 1.6) / 13), cy0 + ch * .52, s * (cw + .003), gl, .004);
    for (const x of [-2.6, 0, 2.6]) { const v = add(new THREE.CylinderGeometry(.09, .12, .16, 12).translate(x, cy0 + ch + .14, 0), dark); v.castShadow = false; } }
  // ── floor, benches (low, so the seated rig figures' heads sit in the middle of the windows), open platforms with railings and steps ──
  box(BL, .08, BW - .1, 0, FLOOR - .04, 0, wood);
  for (let i = 0; i < NW; i++) for (const s of [-1, 1]) { box(.5, .07, .84, WX(i) - .1, FLOOR + .3, s * (HW - .5), wood, .02); box(.07, .62, .84, WX(i) - .38, FLOOR + .6, s * (HW - .5), wood, .02); }
  for (const s of [-1, 1]) { const px = s * (HL + PLAT / 2); box(PLAT, .09, BW - .2, px, FLOOR - .045, 0, wood); box(.05, .05, BW - .3, s * (HL + PLAT - .03), FLOOR + .95, 0, brass, .02);
    for (const z of [-1, 1]) { for (const dx of [.06, PLAT - .04]) { const p = add(new THREE.CylinderGeometry(.018, .018, .98, 8).translate(s * (HL + dx), FLOOR + .47, z * (HW - .16)), iron); p.castShadow = false; } box(PLAT - .1, .04, .04, px, FLOOR + .95, z * (HW - .16), brass, .015);
      box(.5, .05, .3, px, FLOOR - .36, z * (HW + .02), wood); box(.5, .05, .3, px, FLOOR - .68, z * (HW + .14), wood); box(.04, .7, .04, px + .23, FLOOR - .38, z * (HW + .08), iron, .01); } }
  // ── frame, truss rods, couplers, trucks ──
  for (const s of [-1, 1]) { box(BL + 2 * PLAT, .2, .14, 0, FLOOR - .2, s * (HW - .28), dark); const rod = add(new THREE.CylinderGeometry(.014, .014, 5.2, 6).rotateZ(PI / 2).translate(0, FLOOR - .62, s * (HW - .3)), iron); rod.castShadow = false;
    for (const x of [-1.3, 1.3]) box(.05, .34, .05, x, FLOOR - .45, s * (HW - .3), iron, .01); for (const e of [-1, 1]) { const dg = add(new THREE.CylinderGeometry(.014, .014, 1.75, 6).rotateZ(PI / 2 + e * .2).translate(e * 3.45, FLOOR - .45, s * (HW - .3)), iron); dg.castShadow = false; }
    box(.5, .16, .22, s * (HL + PLAT + .2), CY, 0, dark); box(.1, .26, .3, s * (HL + PLAT + .46), CY, 0, iron); }
  const axles = [];
  for (const tx of [-TRKX, TRKX]) { box(.3, .16, BW - .5, tx, .8, 0, dark); for (const s of [-1, 1]) { box(2.0, .2, .09, tx, .46, s * (ZW + .15), dark, .02); for (const dx of [-.36, .36]) { const sp = add(new THREE.CylinderGeometry(.06, .06, .22, 8).translate(tx + dx, .64, s * (ZW + .15)), iron); sp.castShadow = false; } }
    for (const ax of [-AXB, AXB]) { const a = new THREE.Group(); a.position.set(tx + ax, RW, 0); const rod = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.6, 8).rotateX(PI / 2), iron); a.add(rod);
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(RW, RW, .11, 28).rotateX(PI / 2).translate(0, 0, s * ZW), dark), ty = new THREE.Mesh(new THREE.TorusGeometry(RW - .012, .028, 8, 32).translate(0, 0, s * (ZW + .03)), steel), hub = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .15, 12).rotateX(PI / 2).translate(0, 0, s * (ZW + .02)), iron), sk = new THREE.Mesh(G.rbox(.07, RW * 1.5, .03, .01).translate(0, 0, s * (ZW + .06)), iron); for (const m of [w, ty, hub, sk]) { m.castShadow = true; a.add(m); } }
      group.add(a); axles.push(a); } }
  // ── window glass ──
  const glass = M.memo('coach_glass', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#a9c2d0'), roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 2.4, transparent: true, opacity: .17, depthWrite: false })));
  // the lower sash is raised: glass only in the upper part, so the passengers' faces read clean
  for (const s of [-1, 1]) for (let i = 0; i < NW; i++) { const gh = (WTOP - SILL) * .44, m = add(new THREE.PlaneGeometry(WW, gh), glass, false); m.position.set(WX(i), WTOP - gh / 2, s * (HW - .03)); m.rotation.y = s > 0 ? 0 : PI; m.receiveShadow = false; m.renderOrder = 3; box(WW, .035, .03, WX(i), WTOP - gh, s * (HW - .03), wood, .005); }
  // ── passengers: one seat per window and side, on the bench behind the window, facing forward (+X) ──
  const pax = [], SEATY = .335, HIPZ = HW - .38;
  for (const s of [1, -1]) for (let i = 0; i < NW; i++) { const k = pax.length, def = PAX[Math.floor(hash(seed * 31 + k * 7.3) * PAX.length)];
    pax.push({ fig: R6.make(ctx, def), def, s, i, k, h: hash(seed * 17 + k * 3.1), h2: hash(seed * 5 + k * 9.7), seat: V(WX(i) - .06, FLOOR, s * HIPZ) }); }
  if (o.parent) o.parent.add(group);
  const wp = new THREE.Vector3(), q = new THREE.Quaternion(), lk = new THREE.Vector3();
  const shown = () => { for (let g = group; g; g = g.parent) if (!g.visible) return false; return !!group.parent; };
  const api = { group, pax, dims: { L: BL + 2 * PLAT + .92, bodyL: BL, W: BW, floorY: FLOOR, roofTop: WALLT + .62 }, anchors: { couplerF: V(HL + PLAT + .46, CY, 0), couplerR: V(-(HL + PLAT + .46), CY, 0), roofTop: V(0, WALLT + .62, 0) },
    set({ wheel = null } = {}) { if (wheel != null) for (const a of axles) a.rotation.z = -wheel * .8 / RW; },
    people(t, { fill = 1, mood = 'calm', look = null, cam = null } = {}) {
      group.updateMatrixWorld(true); const vis = shown(), cp = cam || ctx.camera.position; group.getWorldQuaternion(q); const fw = V(1, 0, 0).applyQuaternion(q), yaw = Math.atan2(fw.z, fw.x);
      for (const p of pax) { const md = typeof mood === 'function' ? mood(p.k, t, p) : mood;
        if (!vis || p.h >= fill || md == null) { p.fig.draw({ on: false }, { t }); continue; }
        const set = MOODS[md], e = set ? set[Math.floor(hash(p.k * 3.3 + Math.floor(t / (1.3 + p.h2) + p.h * 7)) * set.length)] : (R6.EX[md] ? md : 'calm');
        const brake = md === 'brake' ? 1 : 0, ride = Math.sin(t * 2.3 + p.h * 6) * .012;
        wp.copy(p.seat).add(V(brake * .08 + ride, 0, 0)).applyMatrix4(group.matrixWorld);
        let S = R6.sit(p.fig.G, [wp.x, wp.y, wp.z], yaw, SEATY);
        S.lean = (S.lean || 0) + brake * .38 + Math.sin(t * 1.7 + p.h * 4) * .02;                      // thrown forward when braking, a little sway with the ride
        if (e === 'laugh' || e === 'grin') S.bob = Math.abs(Math.sin(t * 9 + p.h * 7)) * .012;
        if (md === 'cheer' && p.h2 < .7) S = A.over(S, A.wave(t + p.h * 3, { side: p.s > 0 ? 'L' : 'R' }));   // the window-side hand waves
        lk.copy(look || cp).add(V((p.h - .5) * .6, 0, 0));
        p.fig.draw({ ...S, lookAt: [lk.x, lk.y, lk.z], E: R6.expr({ ...exOf(p.def, e, R6.EX), blink: R6.blink(t, 3 + p.k) }) }, { t }); } } };
  api.set({ wheel: o.wheel ?? 0 }); return api;
}

// demo: the green coach at x = −11 (sheet subject) and the red coach at x = 2, rail head y = .30 over the ground y = 0
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const B = await build(ctx, { livery: 'hill', seed: 8, parent: ctx.scene }), Ar = await build(ctx, { livery: 'flat', seed: 3, parent: ctx.scene });
  B.group.position.set(-11, L.RAIL_TOP, 0); Ar.group.position.set(2, L.RAIL_TOP, 0); TR.track(ctx, { x0: -24, x1: 14, ballast: true });
  const box = new THREE.Box3().setFromObject(B.group);
  const views = [
    { pos: [-14, 3.2, 12], look: [-3, 2.2, 0], fov: 46, both: 1, ma: 'happy', fb: .5, mb: 'calm' },
    { pos: [1, 2.9, 5.2], look: [2, 2.6, 0], fov: 40, both: 1, ma: 'happy', fb: .5, mb: 'calm' },
    { pos: [-13, 2.9, 5.6], look: [-11, 2.6, 0], fov: 40, both: 1, fa: .1, ma: 'bored', fb: .1, mb: 'bored' },
    { pos: [4.5, 2.8, 5.4], look: [2, 2.6, 0], fov: 40, both: 1, ma: 'brake', fb: .5, mb: 'calm' },
    { pos: [-6, 2.2, 15], look: [1, 2.6, 0], fov: 34, both: 1, ma: 'cheer', fb: .5, mb: 'calm' },
    { pos: [9, 2.6, 7.5], look: [1, 2.5, 0], fov: 40, both: 1, ma: 'happy', fb: .6, mb: 'calm', state: 'moon' } ];
  const S = await showcase(ctx, B.group, { front: 'x', box, groundY: 0, views, onView: (i, v) => { Ar.group.visible = !!v.both; } });
  return { ...S, update(t) { S.update(t); const v = S.views[Math.max(0, Math.min(S.views.length - 1, Math.floor(t + 1e-6)))], cp = new THREE.Vector3(...v.pos), tt = t * 3 + 1.3;
    Ar.people(tt, { fill: v.fa ?? 1, mood: v.ma || 'happy', cam: cp }); B.people(tt, { fill: v.both ? v.fb ?? 1 : 1, mood: v.both ? v.mb || 'calm' : 'happy', cam: cp }); } };
}
