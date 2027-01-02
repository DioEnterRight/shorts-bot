// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_office.js: STONE OFFICE of the fort cluster in the evening (a commander's study): a big desk with candles, a ledger, papers, an inkwell with a quill, an envelope and a seal,
// a high-backed leather chair, a framed map of a star fort, a red banner with a gold crown, a wall shelf with books and scrolls, a rug, a plank door and a wall lantern.
// Room 4.4 (X) x 5 (Z) x 3.1 m of cream stone blocks (sets/fort_room.js), a segmental barrel vault with two ribs (Z axis), a window with lead bars in the NORTH wall, the door in the south wall (behind the camera).
// Units: metres, Y up; local origin = floor centre. All writing is illegible scribble (no real text).
// build(ctx, { origin = ORIGIN.office ([4200, 0, 360]) }) -> { group, origin, update(t), spots, cams, hands, desk, candles, lantern, deskGroup }. The set adds itself to ctx.scene; no o.rot.
//   spots (WORLD) = { seated (the chair, sitting), visitor (standing in front of the desk), door }; hands = WORLD points on the desk top for a visitor's hands ({ visitorL, visitorR }).
//   cams (WORLD [x, y, z, tx, ty, tz, fov]) = { main, desk (over the visitor's shoulder at the chair), wide, window (north wall: window, banner, shelf) }.
// Parts (each returns { group, ... }, real metres, nothing added to the scene): desk (origin on the floor at the centre, visitor side = +Z), chair (sits facing +Z), candelabra (stands on y = 0; light, set(k, flick, t)),
//   ledger, paperStack, inkwell (lie / stand on y = 0), fortMap, banner, bookshelf (on a wall: XY plane facing +Z), rug, plankDoor, leadWindow(opening).
// Light state fort_office: dusk through the window (the engine sun) + candles on the desk (point light with shadow, the main warm pool) + a wall lantern on the east wall (fill outside the main view).
//   The set builds ctx.envs.fort_office and re-centres the shadow map on itself when the state is applied.
// Demo: ?m=sets/fort_office (4 views: main, desk, wide, window; &view=<name> pins one).
// Example: const o = await build(ctx); ctx.setState('fort_office'); o.update(t);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import * as L from '../core/layout.js';
import { PAL, originOf, camAt } from './fort_layout.js';
import { Blocks, wall, vault, ring, mats as stoneMats, STONE, FLOOR, C } from './fort_stone.js';
import { stoneRoom, makeEnv, windowView } from './fort_room.js';
import { wallLantern, additive } from '../props/lantern.js';
import * as Key from '../props/old_key.js';

const V3 = THREE.Vector3, PI = Math.PI, RIB = PAL.rib.map(C);
// ── dimensions and layout (metres; the desk has its own frame: x along its length, +z = visitor side) ─
export const ROOM = { w: 4.4, d: 5.0, h: 3.1, spring: 2.45, ribs: [-.85, .85] };
export const WIN = { c: -.25, w: .9, yb: .93, ys: 2.15 }, DOORP = { c: -1.0, w: 1.0, ys: 1.55 };
export const DESK = { w: 1.7, d: .8, h: .78, x: -.5, z: -.9, yaw: .07 }, SEAT = { x: -.15, z: -.78 }, HERO = { x: -.5, z: .62 };
const CANDLE_I = 5.4, LANTERN_I = 2.8;
// local cameras [[pos], [target], fov]
export const CAMS = { main: [[1.8, 1.95, 2.3], [-.62, 1.42, -.8], 55], desk: [[.8, 1.6, 1.9], [-.84, 1.38, -1.46], 40], wide: [[1.9, 2.25, 2.32], [-.6, 1.15, -.9], 62], window: [[.3, 1.55, 1.6], [-.3, 1.75, -2.5], 54] };

// ── geometry helpers ─
const clean = g => { const y = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(clean), false);
const rbox = (sx, sy, zParam, x = 0, y = 0, z = 0, r = .012) => new RoundedBoxGeometry(sx, sy, zParam, 2, Math.min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), seg);
const tf = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
// wooden part: rounded box with UV in metres (the grain runs along the axis ax: 0 = X, 1 = Y, 2 = Z), every part at another place in the texture
function wbox(rnd, sx, sy, zParam, x, y, z, ax = 0, r = .012) {
  const g = new RoundedBoxGeometry(sx, sy, zParam, 2, Math.min(r, sx * .45, sy * .45, zParam * .45)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, ou = rnd() * 3, ov = rnd() * 3, T = .8;
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], dm = a[0] >= a[1] && a[0] >= a[2] ? 0 : (a[1] >= a[2] ? 1 : 2);
    const o = [0, 1, 2].filter(k => k !== dm), u = o.includes(ax) ? ax : o[0], v = o.find(k => k !== u);
    uv.setXY(i, q[u] / T + ou, q[v] / T + ov);
  }
  return g.translate(x, y, z);
}
// collector of parts by material: one material = one merged mesh
class Parts {
  constructor() { this.m = new Map(); }
  add(mat, ...gs) { if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(...gs); return this; }
  build(G, cast = true) { for (const [mat, gs] of this.m) { const me = new THREE.Mesh(merge(gs), mat); me.castShadow = cast; me.receiveShadow = true; G.add(me); } this.m.clear(); return G; }
}

// ── materials (matte, painted variation; post raises saturation x 1.34, so the colours are muted) ─
let _M = null;
function M() {
  if (_M) return _M;
  const P = L.PAL, rnd = util.rng(5516);
  const grain = util.canvasTex(512, 512, (g, w, h) => {   // wood: wide streaks, grain and a few knots (light grey-brown, the material gives the colour)
    g.fillStyle = '#d6cfc6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { const y = rnd() * h, hh = 14 + rnd() * 70; g.fillStyle = rnd() > .5 ? 'rgba(255,248,236,.09)' : 'rgba(70,46,28,.09)'; g.fillRect(0, y, w, hh); }
    for (let i = 0; i < 170; i++) { const y = rnd() * h, x = rnd() * w, l = 90 + rnd() * 400, t = 1 + rnd() * 2.2; g.fillStyle = rnd() > .3 ? `rgba(58,36,22,${(.05 + rnd() * .1).toFixed(3)})` : 'rgba(255,246,230,.09)'; g.fillRect(x, y, l, t); g.fillRect(x - w, y, l, t); }
    for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h; g.strokeStyle = 'rgba(58,36,22,.16)'; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(x, y, k * 9, k * 4, 0, 0, 2 * PI); g.stroke(); } }
  }, { repeat: true });
  const glow = util.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(.25, 'rgba(255,176,96,.5)'); gr.addColorStop(.6, 'rgba(255,136,56,.14)'); gr.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const wood = (col, rough = .76) => new THREE.MeshStandardMaterial({ color: col, map: grain, roughness: rough, metalness: 0 });
  const flat = (col, rough = .9, metal = 0) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal });
  _M = { grain, glow,
    oak: wood('#7d5d43'), oakTop: wood('#916c4a', .66), oakDark: wood('#5c4331', .8),
    brass: flat('#c2a362', .42, .7), brassDark: flat(P.brassDark, .5, .7), iron: flat('#1a1b22', .7, .25), lead: flat('#2b303b', .6, .3),
    paper: flat('#ebe1c6', .95), paperDark: flat('#d6c59d', .95), paperWarm: flat('#e2d2aa', .95),
    wax: new THREE.MeshStandardMaterial({ color: '#efe5cb', roughness: .6, emissive: '#5a3a18', emissiveIntensity: .35 }),
    leatherRed: flat('#6c2c2e', .7), leatherBrown: flat('#523626', .72), leatherGreen: flat('#34493c', .72), leatherNavy: flat('#2c3656', .72), leatherTan: flat('#8c6a48', .75),
    inkGlass: flat('#1b2136', .25, .1), feather: new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: .9, side: THREE.DoubleSide }), cloth: flat('#8a2d33', .95), fringe: flat('#cdbf9c', 1) };
  return _M;
}
// illegible writing: a line of 'words' of broken waves
const scribble = (g, rnd, x0, x1, y, a = 3) => { g.beginPath(); let x = x0; while (x < x1) { const xe = Math.min(x1, x + 14 + rnd() * 30); g.moveTo(x, y + (rnd() - .5) * a); for (let q = x + 4; q <= xe; q += 4) g.lineTo(q, y + (rnd() - .5) * 2 * a); x = xe + 6 + rnd() * 6; } g.stroke(); };
let _page = null;
function pageMat() {   // written page of the ledger: rules, columns of sums, waves (no legible text); u = 0 is the spine
  if (_page) return _page; const rnd = util.rng(882);
  const tex = util.canvasTex(384, 512, (g, W, H) => {
    g.fillStyle = '#ede3c7'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) { const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() > .5 ? 'rgba(250,244,224,.5)' : 'rgba(190,160,110,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.strokeStyle = 'rgba(150,96,70,.45)'; g.lineWidth = 1.5; for (const x of [W * .64, W * .82]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, H - 24); g.stroke(); }
    g.beginPath(); g.moveTo(24, 58); g.lineTo(W - 20, 58); g.moveTo(24, 63); g.lineTo(W - 20, 63); g.stroke();
    g.strokeStyle = 'rgba(46,38,48,.82)'; g.lineWidth = 2.6; g.lineCap = 'round'; scribble(g, rnd, 70, W * .5, 40, 3);
    for (let y = 86; y < H - 30; y += 25) { if (rnd() < .12) continue; g.lineWidth = 2.4; scribble(g, rnd, 30, 30 + (W * .56 - 30) * (.55 + rnd() * .45), y, 2.6); g.lineWidth = 2; scribble(g, rnd, W * .67, W * .67 + 20 + rnd() * 26, y, 2.4); if (rnd() > .4) scribble(g, rnd, W * .85, W * .85 + 16 + rnd() * 24, y, 2.4); }
    const gs = g.createLinearGradient(0, 0, W * .16, 0); gs.addColorStop(0, 'rgba(96,66,36,.42)'); gs.addColorStop(1, 'rgba(96,66,36,0)'); g.fillStyle = gs; g.fillRect(0, 0, W * .16, H);
  });
  return (_page = new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
}

// ── writing desk: thick top, two pedestals with drawers (both sides) and brass pulls, side panels, a drawer between the pedestals and a front panel
export function desk(ctx) {
  const m = M(), G = new THREE.Group(), P = new Parts(), rnd = util.rng(301); G.name = 'desk';
  const W = DESK.w, D = DESK.d, H = DESK.h, tt = .075, pw = .50, pd = .70, px = W / 2 - pw / 2 - .04, y0 = .085, yb = H - tt - .03, ph = yb - y0, cw = 2 * (px - pw / 2), ah = .125, ay = yb - ah / 2;
  const pull = (x, y, z, zParam) => {   // pull: plate, two pins and a drop handle
    P.add(m.brass, tf(new THREE.TorusGeometry(.034, .0075, 8, 14, PI), x, y + .014, z + zParam * .012, 0, PI - zParam * .35));
    for (const k of [-1, 1]) P.add(m.brass, new THREE.SphereGeometry(.0125, 10, 8).translate(x + k * .034, y + .014, z + zParam * .01));
    P.add(m.brassDark, rbox(.105, .034, .008, x, y + .012, z + zParam * .002, .004)); };
  P.add(m.oakTop, wbox(rnd, W, tt, D, 0, H - tt / 2, 0, 0, .024));
  P.add(m.oakDark, wbox(rnd, W - .05, .034, D - .05, 0, yb + .015, 0, 0, .012));
  for (const s of [-1, 1]) {
    P.add(m.oakDark, wbox(rnd, pw + .045, y0, pd + .045, s * px, y0 / 2, 0, 0, .016));
    P.add(m.oak, wbox(rnd, pw, ph, pd, s * px, y0 + ph / 2, 0, 1, .014));
    const dh = (ph - .04) / 3;
    for (const zParam of [-1, 1]) for (let i = 0; i < 3; i++) { const yc = y0 + .02 + dh * (i + .5), zf = zParam * (pd / 2 + .008); P.add(m.oakTop, wbox(rnd, pw - .07, dh - .026, .03, s * px, yc, zf, 0, .013)); pull(s * px, yc, zf + zParam * .015, zParam); }
    for (const k of [-1, 1]) P.add(m.oakTop, wbox(rnd, .03, ph - .1, pd / 2 - .075, s * (px + pw / 2 + .006), y0 + ph / 2, k * (pd / 4 - .005), 1, .013));
  }
  P.add(m.oak, wbox(rnd, cw + .02, ah, pd - .05, 0, ay, 0, 0, .012));
  for (const zParam of [-1, 1]) { const zf = zParam * (pd / 2 - .025 + .008); P.add(m.oakTop, wbox(rnd, cw - .08, ah - .03, .03, 0, ay, zf, 0, .012)); pull(0, ay - .004, zf + zParam * .015, zParam); }
  const mh = yb - ah - .11;
  P.add(m.oak, wbox(rnd, cw + .02, mh, .03, 0, .11 + mh / 2, pd / 2 - .07, 0, .01));
  P.add(m.oakTop, wbox(rnd, cw - .12, mh - .14, .02, 0, .11 + mh / 2, pd / 2 - .052, 0, .012));
  P.build(G); return { group: G, topY: H };
}

// ── high-backed chair: posts with finials, leather back with studs, leather cushion ─
export function chair(ctx) {
  const m = M(), G = new THREE.Group(), P = new Parts(), rnd = util.rng(302); G.name = 'chair';
  const sw = .52, sd = .50, sh = .46, lg = .058, bx = sw / 2 - lg / 2, bz = sd / 2 - lg / 2, top = 1.40;
  for (const s of [-1, 1]) {
    P.add(m.oak, wbox(rnd, lg, top, lg, s * bx, top / 2, -bz, 1, .014), wbox(rnd, lg, sh - .03, lg, s * bx, (sh - .03) / 2, bz, 1, .014));
    P.add(m.oakDark, wbox(rnd, .03, .035, sd - lg, s * bx, .17, 0, 2, .01), new THREE.CylinderGeometry(.022, .03, .03, 12).translate(s * bx, top + .008, -bz));
    P.add(m.oakTop, new THREE.SphereGeometry(.043, 14, 10).translate(s * bx, top + .05, -bz));
    for (let i = 0; i < 4; i++) P.add(m.brass, new THREE.SphereGeometry(.009, 8, 6).translate(s * (bx - lg / 2 - .058), .84 + i * .107, -bz + .034));
  }
  P.add(m.oakDark, wbox(rnd, sw - lg, .035, .03, 0, .17, 0, 0, .01));
  P.add(m.oak, wbox(rnd, sw + .02, .06, sd + .02, 0, sh - .03, 0, 0, .016), wbox(rnd, sw - lg, .07, .035, 0, .70, -bz, 0, .012), wbox(rnd, sw + .03, .12, .046, 0, 1.31, -bz, 0, .03));
  P.add(m.oakTop, wbox(rnd, sw - lg - .01, .52, .022, 0, 1.0, -bz, 1, .01));
  P.add(m.leatherGreen, rbox(sw - .07, .05, sd - .08, 0, sh + .012, .01, .022), rbox(sw - lg - .11, .40, .03, 0, 1.0, -bz + .016, .02));
  P.build(G); return { group: G, seatY: sh + .037 };
}

// ── brass three-armed candelabra: three candles, flames = emissive material, glow via additive, point light (decay 2) above the flames ─
export function candelabra(ctx, { I = CANDLE_I, shadow = true } = {}) {
  const m = M(), G = new THREE.Group(), P = new Parts(), Vv = (x, y) => new V3(x, y, 0); G.name = 'candelabra';
  P.add(m.brass, lathe([[0, 0], [.098, 0], [.104, .010], [.098, .022], [.062, .034], [.036, .046], [.024, .066], [.020, .092], [.034, .106], [.036, .118], [.020, .132], [.017, .185], [.028, .198], [.028, .21], [.016, .222], [0, .222]]));
  const cups = [[0, .222, .17], [-.152, .200, .135], [.152, .200, .115]], flames = [], halos = [];   // [x, cup height, candle height]
  for (const s of [-1, 1]) { P.add(m.brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([Vv(0, .150), Vv(s * .045, .128), Vv(s * .105, .132), Vv(s * .148, .165), Vv(s * .152, .202)]), 20, .009, 8), new THREE.SphereGeometry(.015, 10, 8).translate(s * .07, .122, 0)); }
  const fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.6, 1.9) }), fg = lathe([[0, 0], [.0085, .008], [.0125, .022], [.0105, .04], [.005, .058], [0, .07]], 12);
  cups.forEach(([x, y, hc], i) => {
    P.add(m.brass, lathe([[0, 0], [.014, 0], [.05, .014], [.054, .022], [.048, .027], [0, .027]], 20).translate(x, y, 0), new THREE.CylinderGeometry(.024, .021, .034, 16).translate(x, y + .042, 0));
    const yc = y + .03, yt = yc + hc;
    P.add(m.wax, new THREE.CylinderGeometry(.0165, .0175, hc, 14).translate(x, yc + hc / 2, 0), new THREE.SphereGeometry(.0165, 12, 6, 0, 2 * PI, 0, PI / 2).scale(1, .4, 1).translate(x, yt, 0));
    for (let k = 0; k < 2; k++) { const a = i * 2.1 + k * 2.6; P.add(m.wax, new THREE.SphereGeometry(.0065, 8, 6).scale(1, 2.8 + k, 1).translate(x + Math.cos(a) * .0165, yt - .03 - k * .022, Math.sin(a) * .0165)); }
    P.add(m.iron, new THREE.CylinderGeometry(.0018, .0018, .016, 5).translate(x, yt + .012, 0));
    const f = new THREE.Mesh(fg, fm); f.position.set(x, yt + .014, 0); G.add(f); flames.push(f);
    const h = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: m.glow, color: new THREE.Color(1, .64, .32), opacity: .5, depthTest: true }))); h.scale.setScalar(.26); h.position.set(x, yt + .045, 0); h.renderOrder = 5; G.add(h); halos.push(h);
  });
  P.build(G);
  const big = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: m.glow, color: new THREE.Color(1, .60, .28), opacity: .32, depthTest: true }))); big.scale.setScalar(1.1); big.position.set(0, .46, 0); big.renderOrder = 5; G.add(big);
  const light = new THREE.PointLight(new THREE.Color(1, .64, .36), I, 0, 2); light.position.set(0, .56, 0); G.add(light);
  if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .03; light.shadow.camera.near = .08; light.shadow.camera.far = 9; light.shadow.radius = 5; }
  return { group: G, light, flames, set(k, flick = 1, t = 0) { light.intensity = I * k * flick; big.material.opacity = .32 * Math.min(k, 1.3) * flick;
    flames.forEach((f, i) => { f.visible = k > .02; f.scale.set(1, (1 + .10 * Math.sin(t * 9.1 + i * 2.3) + .05 * Math.sin(t * 15.7 + i)) * Math.min(1, k + .3), 1); f.rotation.z = .07 * Math.sin(t * 6.1 + i * 1.7); halos[i].visible = f.visible; halos[i].material.opacity = .5 * Math.min(k, 1.3) * flick; }); } };
}

// ── big leather ledger with brass fittings, open: two rounded blocks of pages, written pages, a bookmark ─
export function ledger(ctx) {
  const m = M(), G = new THREE.Group(), P = new Parts(), pw = .265, ph = .36, N = 14, x0 = .006, prof = u => .018 + .030 * Math.sin(PI * Math.pow(u, .55)); G.name = 'ledger';
  P.add(m.leatherRed, rbox(2 * pw + .05, .014, ph + .04, 0, .007, 0, .006));
  for (const sx of [-1, 1]) { for (const zParam of [-1, 1]) P.add(m.brass, rbox(.06, .019, .06, sx * (pw + .003), .009, zParam * (ph / 2 - .006), .005)); P.add(m.brass, rbox(.03, .017, .07, sx * (pw + .02), .009, 0, .005)); }
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(x0, .012); for (let i = 0; i <= N; i++) sh.lineTo(x0 + i / N * pw, prof(i / N)); sh.lineTo(x0 + pw, .012); sh.closePath();
    const blk = new THREE.ExtrudeGeometry(sh, { depth: ph, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -ph / 2), pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const u = i / N, x = x0 + u * pw, y = prof(u) + .0012; pos.push(x, y, -ph / 2 + .004, x, y, ph / 2 - .004); uv.push(u, s > 0 ? 1 : 0, u, s > 0 ? 0 : 1); }
    for (let i = 0; i < N; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx); sg.computeVertexNormals();
    if (s < 0) { blk.rotateY(PI); sg.rotateY(PI); }
    P.add(m.paperDark, blk); const page = new THREE.Mesh(sg, pageMat()); page.receiveShadow = true; G.add(page);
  }
  P.add(m.cloth, rbox(.014, .003, ph * .7, .003, .0205, ph * .22, .001));
  P.build(G); return { group: G };
}

// ── stack of papers: n sheets slightly turned, a written sheet on top ─
export function paperStack(ctx, { n = 14, seed = 1, w = .21, d = .30 } = {}) {
  const m = M(), G = new THREE.Group(), P = new Parts(), rnd = util.rng(seed * 31 + 7), ms = [m.paper, m.paperWarm, m.paperDark, m.paper]; G.name = 'papers'; let y = 0, ry = 0, ox = 0, oz = 0;
  for (let i = 0; i < n; i++) { const t = .005 + rnd() * .004; ry = (rnd() - .5) * .22; ox = (rnd() - .5) * .022; oz = (rnd() - .5) * .022; P.add(ms[Math.floor(rnd() * ms.length)], tf(new THREE.BoxGeometry(w * (.94 + rnd() * .1), t, d * (.94 + rnd() * .1)), ox, y + t / 2, oz, ry)); y += t; }
  P.build(G);
  const top = new THREE.Mesh(tf(new THREE.PlaneGeometry(w * .88, d * .88).rotateX(-PI / 2), ox, y + .0008, oz, ry), pageMat()); top.receiveShadow = true; G.add(top);
  return { group: G, h: y };
}

// ── inkwell with a quill ─
export function inkwell(ctx) {
  const m = M(), G = new THREE.Group(), P = new Parts(); G.name = 'inkwell';
  P.add(m.inkGlass, lathe([[0, 0], [.036, 0], [.042, .008], [.042, .034], [.034, .048], [.02, .053], [.02, .064], [0, .064]]));
  P.add(m.brass, new THREE.TorusGeometry(.021, .005, 8, 20).rotateX(PI / 2).translate(0, .064, 0));
  P.build(G);
  const q = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, .07); s.bezierCurveTo(.034, .11, .04, .2, .012, .30); s.lineTo(0, .325); s.lineTo(-.01, .29); s.bezierCurveTo(-.034, .2, -.028, .11, 0, .07);
  const vane = new THREE.Mesh(new THREE.ShapeGeometry(s, 10), m.feather), shaft = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .003, .34, 6).translate(0, .15, .0015), m.paperDark);
  vane.castShadow = shaft.castShadow = true; q.add(vane, shaft); q.position.set(0, .05, 0); q.rotation.set(0, .7, -.42); G.add(q);
  return { group: G };
}

// ── map of a fortress: old parchment in a wooden frame, plan of a star-shaped wall with bastions, a castle with towers, a dashed tunnel to a door; no legible text ─
export function fortMap(ctx, { w = 1.45, h = .90 } = {}) {
  const m = M(), G = new THREE.Group(), P = new Parts(), rnd = util.rng(304), fw = .055; G.name = 'fortMap';
  const tex = util.canvasTex(1024, 640, (g, W, H) => {
    g.fillStyle = '#e2cf9f'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 140, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() > .5 ? 'rgba(240,227,184,.35)' : 'rgba(176,140,84,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const eg = g.createRadialGradient(W / 2, H / 2, H * .34, W / 2, H / 2, W * .62); eg.addColorStop(0, 'rgba(120,84,40,0)'); eg.addColorStop(1, 'rgba(120,84,40,.42)'); g.fillStyle = eg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,90,50,.22)'; g.lineWidth = 3; g.beginPath(); for (const x of [W / 3, 2 * W / 3]) { g.moveTo(x, 0); g.lineTo(x, H); } g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    const ink = '#4a2e1a', cx = W * .42, cy = H * .52, S = H * .38, pol = (R, a) => [cx + R * Math.cos(a), cy + R * Math.sin(a)], dg = PI / 180;
    const star = k => { const pts = []; for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * 2 * PI / 5; pts.push(pol(.60 * S * k, a - 22 * dg), pol(.80 * S * k, a - 15 * dg), pol(1.06 * S * k, a), pol(.80 * S * k, a + 15 * dg), pol(.60 * S * k, a + 22 * dg)); } return pts; };
    const path = pts => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
    const disc = (x, y, r, fill, lw = 3) => { g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.fillStyle = fill; g.fill(); g.strokeStyle = ink; g.lineWidth = lw; g.stroke(); };
    g.lineJoin = 'round'; g.setLineDash([14, 10]); g.strokeStyle = 'rgba(70,92,112,.6)'; g.lineWidth = 5; path(star(1.15)); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(150,112,64,.30)'; path(star(1)); g.fill(); g.strokeStyle = ink; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#e6d6aa'; path(star(.80)); g.fill(); g.strokeStyle = ink; g.lineWidth = 3.5; g.stroke();
    for (let i = 0; i < 5; i++) { const p = pol(1.0 * S, -PI / 2 + i * 2 * PI / 5); disc(p[0], p[1], 14, '#d9c28c', 4.5); }
    const k = S * .27; g.fillStyle = 'rgba(150,112,64,.38)'; g.fillRect(cx - k, cy - k, 2 * k, 2 * k); g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(cx - k, cy - k, 2 * k, 2 * k);
    g.fillStyle = '#e6d6aa'; g.fillRect(cx - k * .55, cy - k * .55, k * 1.1, k * 1.1); g.lineWidth = 2; g.strokeRect(cx - k * .55, cy - k * .55, k * 1.1, k * 1.1);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) disc(cx + sx * k, cy + sy * k, k * .30, '#c9ae78', 3.5);
    g.lineWidth = 2; for (const [bx, by, bw, bh] of [[-.52, -.46, .16, .09], [.36, -.44, .14, .1], [-.5, .34, .1, .14], [.4, .2, .12, .08]]) { g.fillStyle = 'rgba(150,112,64,.3)'; g.fillRect(cx + bx * S, cy + by * S, bw * S, bh * S); g.strokeRect(cx + bx * S, cy + by * S, bw * S, bh * S); }
    g.setLineDash([11, 8]); g.strokeStyle = '#8c2f28'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx + k * .3, cy + k); g.quadraticCurveTo(cx + S * .5, cy + S * .98, cx + S * 1.45, cy + S * .85); g.stroke(); g.setLineDash([]);
    const dx = cx + S * 1.45 + 15, dy = cy + S * .85; g.fillStyle = '#8c2f28'; g.beginPath(); g.moveTo(dx - 13, dy + 17); g.lineTo(dx - 13, dy - 4); g.arc(dx, dy - 4, 13, PI, 0); g.lineTo(dx + 13, dy + 17); g.closePath(); g.fill();
    const rx = W * .86, ry = H * .23, rr = 54; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.arc(rx, ry, rr, 0, 2 * PI); g.stroke(); g.beginPath(); g.arc(rx, ry, rr * .72, 0, 2 * PI); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 - PI / 2, R2 = i % 2 ? rr * .6 : rr * (i ? 1.05 : 1.3); g.beginPath(); g.moveTo(rx + R2 * Math.cos(a), ry + R2 * Math.sin(a)); g.lineTo(rx + 9 * Math.cos(a + PI / 2), ry + 9 * Math.sin(a + PI / 2)); g.lineTo(rx + 9 * Math.cos(a - PI / 2), ry + 9 * Math.sin(a - PI / 2)); g.closePath(); g.fillStyle = i % 2 ? '#c9ae78' : ink; g.fill(); g.stroke(); }
    g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e6d6aa' : ink; g.fillRect(56 + i * 38, H - 70, 38, 10); g.strokeRect(56 + i * 38, H - 70, 38, 10); }
    g.lineWidth = 3; g.strokeRect(W * .04, H * .07, W * .2, H * .2); g.lineWidth = 1.5; g.strokeRect(W * .04 + 8, H * .07 + 8, W * .2 - 16, H * .2 - 16);
    g.strokeStyle = 'rgba(70,46,30,.85)'; g.lineWidth = 2.6; g.lineCap = 'round'; for (let i = 0; i < 4; i++) scribble(g, rnd, W * .04 + 24, W * .24 - 24 - (i === 3 ? 60 : 0), H * .07 + 30 + i * 24, 3);
    g.strokeStyle = 'rgba(90,60,36,.7)'; g.lineWidth = 2.2; for (let i = 0; i < 9; i++) { const x = 40 + rnd() * 90, y = H * .36 + rnd() * (H * .42); g.beginPath(); g.moveTo(x - 9, y + 8); g.lineTo(x, y - 8); g.lineTo(x + 9, y + 8); g.stroke(); }
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * fw + .02, h - 2 * fw + .02), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 })); sheet.position.z = .016; sheet.receiveShadow = true; G.add(sheet);
  P.add(m.oakDark, wbox(rnd, w, fw, .045, 0, h / 2 - fw / 2, .0225, 0, .013), wbox(rnd, w, fw, .045, 0, -h / 2 + fw / 2, .0225, 0, .013), wbox(rnd, fw, h - 2 * fw + .004, .045, -w / 2 + fw / 2, 0, .0225, 1, .013), wbox(rnd, fw, h - 2 * fw + .004, .045, w / 2 - fw / 2, 0, .0225, 1, .013));
  P.build(G); return { group: G, w, h };
}

// ── red banner with a darker middle panel, gold lines and a gold crown on a horizontal pole (brackets in the wall). Origin = centre of the pole on the wall, the cloth hangs down, facing +Z ─
function crown(g, cx, cy, s, col = '#d2a23c', dark = '#7d5c1c') {
  g.save(); g.translate(cx, cy); g.lineJoin = 'round'; g.lineWidth = s * .07; g.strokeStyle = dark; g.fillStyle = col;
  g.beginPath(); g.moveTo(-.5 * s, .2 * s); g.lineTo(-.58 * s, -.2 * s); g.lineTo(-.27 * s, .03 * s); g.lineTo(0, -.44 * s); g.lineTo(.27 * s, .03 * s); g.lineTo(.58 * s, -.2 * s); g.lineTo(.5 * s, .2 * s); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.rect(-.5 * s, .2 * s, s, .2 * s); g.fill(); g.stroke();
  for (const [x, y] of [[-.58, -.2], [0, -.44], [.58, -.2]]) { g.beginPath(); g.arc(x * s, y * s - .05 * s, .085 * s, 0, 2 * PI); g.fill(); g.stroke(); }
  for (const [x, c2] of [[-.28, '#8e2a30'], [0, '#2e3a66'], [.28, '#8e2a30']]) { g.beginPath(); g.arc(x * s, .3 * s, .05 * s, 0, 2 * PI); g.fillStyle = c2; g.fill(); }
  g.restore();
}
export function banner(ctx, { w = .48, len = 1.06, tip = .18 } = {}) {
  const m = M(), G = new THREE.Group(), P = new Parts(), zc = .085; G.name = 'banner';
  const tex = util.canvasTex(256, 640, (g, W, H) => {
    g.fillStyle = '#9c2f36'; g.fillRect(0, 0, W, H); g.fillStyle = '#7e2229'; g.fillRect(W * .30, 0, W * .40, H); g.fillStyle = '#c79a3a'; g.fillRect(W * .285, 0, W * .02, H); g.fillRect(W * .695, 0, W * .02, H);
    for (let i = 0; i < 7; i++) { const x = (i + .5) / 7 * W, gr = g.createLinearGradient(x - 22, 0, x + 22, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, i % 2 ? 'rgba(0,0,0,.11)' : 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - 22, 0, 44, H); }
    const gv = g.createLinearGradient(0, 0, 0, H); gv.addColorStop(0, 'rgba(0,0,0,.16)'); gv.addColorStop(.12, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,.10)'); g.fillStyle = gv; g.fillRect(0, 0, W, H);
    crown(g, W / 2, H * .40, W * .34);
    g.fillStyle = '#c79a3a'; g.fillRect(0, H * .925, W, H * .02); g.fillStyle = '#8a661a'; g.fillRect(0, H * .945, W, H * .055); g.fillStyle = '#d3a84a'; for (let x = 0; x < W; x += 7) g.fillRect(x, H * .945, 4, H * .055);
  });
  const geo = new THREE.PlaneGeometry(w, 1, 12, 28), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = .5 - p.getY(i), u = x / w + .5, Lx = len + tip * (1 - Math.abs(2 * u - 1)); p.setXYZ(i, x * (1 - .04 * v), -v * Lx, .016 * Math.sin(u * 9.2 + 1) * (.25 + .75 * v) + .010 * Math.sin(v * 7 + u * 3) * v); }
  geo.computeVertexNormals();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .96, side: THREE.DoubleSide })); cloth.position.set(0, -.02, zc); cloth.castShadow = cloth.receiveShadow = true; G.add(cloth);
  P.add(m.oakDark, new THREE.CylinderGeometry(.015, .015, w + .2, 12).rotateZ(PI / 2).translate(0, 0, zc));
  P.add(m.cloth, new THREE.CylinderGeometry(.024, .024, w, 12).rotateZ(PI / 2).translate(0, 0, zc));
  for (const s of [-1, 1]) { P.add(m.brass, new THREE.SphereGeometry(.03, 14, 10).translate(s * (w / 2 + .115), 0, zc)); P.add(m.iron, rbox(.02, .02, zc + .01, s * (w / 2 + .05), 0, zc / 2, .004), rbox(.034, .10, .012, s * (w / 2 + .05), 0, .006, .004)); }
  P.build(G); return { group: G };
}

// ── wall shelf (cabinet) with books and scrolls. Origin = bottom centre on the wall, +Z out of the wall ─
export function bookshelf(ctx, { w = 1.15, h = .92, d = .25 } = {}) {
  const m = M(), G = new THREE.Group(), P = new Parts(), rnd = util.rng(305), cols = [m.leatherRed, m.leatherNavy, m.leatherBrown, m.leatherGreen, m.leatherTan, m.leatherBrown]; G.name = 'bookshelf';
  for (const s of [-1, 1]) P.add(m.oak, wbox(rnd, .036, h, d, s * (w / 2 - .018), h / 2, d / 2, 1, .012));
  P.add(m.oakTop, wbox(rnd, w + .06, .042, d + .03, 0, .021, d / 2 + .015, 0, .014), wbox(rnd, w - .05, .034, d - .01, 0, h / 2, d / 2, 0, .01), wbox(rnd, w + .06, .042, d + .03, 0, h - .021, d / 2 + .015, 0, .014));
  P.add(m.oakDark, wbox(rnd, w - .04, h - .05, .014, 0, h / 2, .007, 0, .004));
  const book = (x, y, t, bh, bd, mat, lean = 0) => { for (const [q, mm] of [[rbox(t, bh, bd, 0, bh / 2, 0, .009), mat], [rbox(t + .003, .012, .008, 0, bh * .78, bd / 2, .002), m.brass], [rbox(t + .003, .012, .008, 0, bh * .2, bd / 2, .002), m.brass]]) P.add(mm, tf(q, x, y, d * .52, 0, 0, lean)); };
  const row = (y, x0, x1, hmax) => { let x = x0, i = 0; while (x < x1) { const t = .036 + rnd() * .04, bh = hmax * (.72 + rnd() * .28); book(x + t / 2, y, t, bh, .17 + rnd() * .04, cols[Math.floor(rnd() * cols.length)]); x += t + .004; i++; } return x; };
  const yl = .042, yu = h / 2 + .017, xe = row(yl, -w / 2 + .05, w / 2 - .34, .36);
  book(xe + .11, yl, .05, .30, .19, m.leatherNavy, .32);
  row(yu, -w / 2 + .05, -w / 2 + .40, .34);
  const scroll = (x, y) => { P.add(m.paper, new THREE.CylinderGeometry(.034, .034, d * .8, 14).rotateX(PI / 2).translate(x, y, d * .52)); P.add(m.paperDark, new THREE.TorusGeometry(.019, .006, 6, 14).translate(x, y, d * .92 + .002)); P.add(m.cloth, new THREE.TorusGeometry(.035, .006, 6, 16).translate(x, y, d * .62)); };
  for (let i = 0; i < 3; i++) scroll(.14 + i * .072, yu + .034); for (let i = 0; i < 2; i++) scroll(.176 + i * .072, yu + .034 + .061);
  book(.45, yu, .16, .05, .2, m.leatherBrown); book(.455, yu + .05, .15, .042, .19, m.leatherRed);
  P.build(G); return { group: G };
}

// ── dark red rug with a muted border ─
export function rug(ctx, { w = 2.6, d = 1.9 } = {}) {
  const G = new THREE.Group(), rnd = util.rng(306), m = M(); G.name = 'rug';
  const tex = util.canvasTex(512, 384, (g, W, H) => {
    g.fillStyle = '#7a3238'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() > .5 ? 'rgba(40,10,14,.20)' : 'rgba(160,84,70,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const rect = (i, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(i, i, W - 2 * i, H - 2 * i); };
    const dia = (x, y, a, b, col, lw) => { g.beginPath(); g.moveTo(x - a, y); g.lineTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.closePath(); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); };
    rect(8, '#4d1e24', 16); rect(24, '#a88a52', 5); rect(40, '#36406a', 16); rect(56, '#a88a52', 4);
    dia(W / 2, H / 2, 124, 80, '#a88a52', 5); dia(W / 2, H / 2, 96, 60, '#36406a', 9); dia(W / 2, H / 2, 42, 26, '#a88a52', 4);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) dia(W / 2 + sx * (W / 2 - 96), H / 2 + sy * (H / 2 - 96), 20, 15, '#a88a52', 3);
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), side = new THREE.MeshStandardMaterial({ color: '#55232a', roughness: 1 });
  const me = new THREE.Mesh(new RoundedBoxGeometry(w, .016, d, 2, .007), [side, side, top, side, side, side]); me.position.y = .008; me.receiveShadow = true; G.add(me);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(rbox(.05, .006, d - .03, s * (w / 2 + .022), .003, 0, .002), m.fringe); f.receiveShadow = true; G.add(f); }
  return { group: G };
}

// ── plank door with an arched top and iron fittings. Origin = centre of the threshold, facing +Z ─
export function plankDoor(ctx, { w = 1.0, ys = 1.55 } = {}) {
  const m = M(), G = new THREE.Group(), P = new Parts(), hw = w / 2, s = new THREE.Shape(); G.name = 'plankDoor';
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, ys); s.absarc(0, ys, hw, 0, PI, false); s.lineTo(-hw, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 16 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 1.2, uv.getX(i) * 1.2);
  P.add(m.oak, g);
  for (let i = 1; i < 5; i++) { const x = -hw + i * w / 5; P.add(m.oakDark, new THREE.BoxGeometry(.01, ys + Math.sqrt(hw * hw - x * x) - .02, .006).translate(x, (ys + Math.sqrt(hw * hw - x * x)) / 2, .051)); }
  for (const y of [.42, 1.38]) { P.add(m.iron, rbox(w - .06, .075, .014, 0, y, .056, .005)); for (let i = 0; i < 5; i++) P.add(m.iron, new THREE.SphereGeometry(.016, 8, 6).translate(-hw + .1 + i * (w - .2) / 4, y, .064)); }
  P.add(m.iron, new THREE.TorusGeometry(.05, .009, 8, 18).translate(hw - .17, .98, .068), rbox(.05, .05, .012, hw - .17, 1.03, .058, .004));
  P.build(G); return { group: G };
}

// ── lead bars of the window (op = item of R.openings): frame, vertical and horizontal bars half way in the reveal; they cast shadows into the light patch ─
export function leadWindow(ctx, op) {
  const m = M(), G = new THREE.Group(), P = new Parts(), hw = op.hw, hy = op.ys - op.yb, b = .022; G.name = 'leadWindow';
  const bar = (xa, ya, xb, yb2, t = b) => { const dx = xb - xa, dy = yb2 - ya; return new THREE.BoxGeometry(Math.hypot(dx, dy), t, t).rotateZ(Math.atan2(dy, dx)).translate((xa + xb) / 2, (ya + yb2) / 2, 0); };
  const hwAt = y => (y <= hy ? hw : Math.sqrt(Math.max(0, hw * hw - (y - hy) * (y - hy))));
  for (const x of [-hw / 3, hw / 3]) P.add(m.lead, bar(x, 0, x, hy + Math.sqrt(hw * hw - x * x)));
  for (let y = .3; y < hy + hw - .08; y += .3) { const h2 = hwAt(y); P.add(m.lead, bar(-h2, y, h2, y)); }
  P.add(m.lead, bar(-hw + .014, 0, -hw + .014, hy, .034), bar(hw - .014, 0, hw - .014, hy, .034), bar(-hw, .016, hw, .016, .034), new THREE.TorusGeometry(hw - .014, .017, 6, 24, PI).translate(0, hy, 0));
  P.build(G); G.position.copy(op.center).addScaledVector(op.out, op.depth * .55); G.position.y = op.yb; G.rotation.y = Math.atan2(op.normal.x, op.normal.z);
  return { group: G };
}

// dusk sky behind the window: blue gradient, warm band at the horizon, first stars, hills and a battlemented wall (horizon about 1 m above the floor)
function skyTex() {
  const rnd = util.rng(881);
  return util.canvasTex(256, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 100, 0, 350); gr.addColorStop(0, '#2a4488'); gr.addColorStop(.55, '#4f78bd'); gr.addColorStop(.88, '#8fb4dc'); gr.addColorStop(1, '#e6c3a6'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(235,240,255,${(.35 + rnd() * .5).toFixed(2)})`; g.fillRect(rnd() * W, 110 + rnd() * 120, 1.6, 1.6); }
    g.fillStyle = '#2b3a66'; g.beginPath(); g.moveTo(0, 352); for (let x = 0; x <= W; x += 16) g.lineTo(x, 338 + 12 * Math.sin(x * .021 + 1) + 7 * Math.sin(x * .05)); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    g.fillStyle = '#18213f'; g.fillRect(0, 362, W, H - 362); for (let x = 0; x < W; x += 14) g.fillRect(x, 355, 8, 8);
  });
}

// ── SET ──────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const OR = originOf(o, 'office'), G = new THREE.Group(), sm = stoneMats(), B = new Blocks(5516), BF = new Blocks(5517), { w, d, h, spring } = ROOM; G.name = 'fortOffice'; G.position.set(...OR); ctx.scene.add(G);
  // walls with the window (N) and the door (S), shell
  const R = stoneRoom(ctx, B, { w, d, h, course: .31, openings: [{ wall: 'N', c: WIN.c, w: WIN.w, yb: WIN.yb, ys: WIN.ys }, { wall: 'S', c: DOORP.c, w: DOORP.w, yb: 0, ys: DOORP.ys }] }); G.add(R.group);
  const win = R.openings[0], dr = R.openings[1];
  // segmental barrel vault (Z axis): springing at spring, apex h; two ribs on corbels, a cornice at the springing
  const rise = h - spring, VR = (w * w / 4 + rise * rise) / (2 * rise), vcy = h - VR, a0 = Math.asin((spring - vcy) / VR), at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  vault(B, { cx: 0, cy: vcy, R: VR, a0, a1: PI - a0, z0: -d / 2, z1: d / 2, n: 9 });
  for (const zr of ROOM.ribs) { ring(B, { cx: 0, cy: vcy, rIn: VR - .13, rOut: VR + .03, a0, a1: PI - a0, n: 11, z: zr - .15, depth: .30, cols: RIB }); for (const s of [-1, 1]) B.box(at(s * (w / 2 - .09), spring - .08, zr), .18, .14, .36, RIB[1], .02); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) B.box(at(s * (w / 2 - .035), spring - .05, -d / 2 + (i + .5) * d / 6), .09, .12, d / 6 - .02, STONE[(i * 3 + (s > 0 ? 1 : 0)) % STONE.length], .016);
  G.add(B.mesh(sm.block));
  // stone paving
  wall(BF, { O: new V3(w / 2, 0, -d / 2), V: new V3(0, 0, 1), N: new V3(0, 1, 0), Lu: w, Lv: d, course: .62, len: [.5, .95], depth: .14, gap: .02, jit: .004, cols: FLOOR }); G.add(BF.mesh(sm.floor, 'floor'));
  // window: view of the dusk + lead bars; door in the south wall
  G.add(windowView(ctx, win, skyTex(), { gain: 1.15, pad: 1.3, dist: .7 }), leadWindow(ctx, win).group);
  const door = plankDoor(ctx, { w: DOORP.w, ys: DOORP.ys }); door.group.position.set(dr.center.x, 0, d / 2 + .30); door.group.rotation.y = PI; G.add(door.group);
  // desk with the chair and the rug (own frame DG: x along the desk, +z = visitor side)
  const DG = new THREE.Group(); DG.position.set(DESK.x, 0, DESK.z); DG.rotation.y = DESK.yaw; G.add(DG);
  const dk = desk(ctx), ch = chair(ctx), rg = rug(ctx), top = DESK.h; DG.add(rg.group, dk.group, ch.group); rg.group.position.set(.05, 0, -.12); ch.group.position.set(SEAT.x, 0, SEAT.z);
  const put = (o, x, z, ry = 0, y = top) => { o.position.set(x, y, z); o.rotation.y = ry; DG.add(o); return o; };
  const cand = candelabra(ctx); put(cand.group, .68, .10, .6);
  put(ledger(ctx).group, -.02, -.06, .1);
  put(paperStack(ctx, { n: 16, seed: 1 }).group, -.62, -.20, .25); put(paperStack(ctx, { n: 7, seed: 2 }).group, .46, -.25, -.3);
  put(inkwell(ctx).group, .38, -.02);
  const env = Key.envelope(ctx), sl = Key.seal(ctx); env.group.position.set(.0, top + .005, .28); env.group.rotation.set(-PI / 2, 0, .3); DG.add(env.group); put(sl.group, .22, .29, .4);
  // walls: map (west), banner and shelf (north), lantern (east, outside the main view = warm fill)
  const mp = fortMap(ctx); mp.group.position.set(-w / 2 + .012, 1.845, -1.02); mp.group.rotation.y = PI / 2; G.add(mp.group);
  const bn = banner(ctx); bn.group.position.set(-1.78, 2.42, -d / 2 + .012); G.add(bn.group);
  const bs = bookshelf(ctx); bs.group.position.set(1.28, 1.2, -d / 2 + .012); G.add(bs.group);
  const lan = wallLantern(ctx, { I: LANTERN_I }); lan.group.position.set(w / 2 - .012, 2.15, .3); lan.group.rotation.y = PI; G.add(lan.group);
  // diffuse light: cool above (dusk), warm below (candle bounce from the desk onto the vault), glint of the window and the warm side of the room
  ctx.envs.fort_office = makeEnv(ctx, { top: [.18, .29, .54], mid: [.30, .37, .52], bot: [.42, .35, .26], glints: [{ dir: [.1, .3, -1], col: [.5, .68, 1], k: 1.3, a: .8 }, { dir: [.55, .45, .6], col: [1, .6, .3], k: .8, a: .7 }] });
  let lampK = 1; const onState = (name, St) => { if (name !== 'fort_office') return; lampK = St.lamps; ctx.setShadowCenter(OR[0], OR[2]); ctx.defaultDome.visible = false; };
  ctx.onState.push(onState); if (ctx.state().replace(/_in$/, '') === 'fort_office') onState('fort_office', L.STATES.fort_office);
  G.updateMatrixWorld(true);
  const Wd = (x, y, z) => DG.localToWorld(new V3(x, y, z));
  return { group: G, desk: dk, candles: cand, lantern: lan, deskGroup: DG,
    spots: { seated: { pos: Wd(SEAT.x, 0, SEAT.z), yaw: DESK.yaw }, visitor: { pos: Wd(HERO.x, 0, HERO.z), yaw: DESK.yaw + PI }, door: { pos: new V3(DOORP.c, 0, d / 2 - .6).add(G.position), yaw: PI } },
    hands: { visitorL: Wd(-.66, top + .03, .30), visitorR: Wd(-.34, top + .03, .27) }, origin: OR,
    cams: Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, camAt(OR, v)])),
    update(t) { cand.set(lampK, 1 + .05 * Math.sin(t * 7.3) + .035 * Math.sin(t * 12.7 + 1.3), t); lan.set(lampK, 1 + .035 * Math.sin(t * 6.3 + 1.7) + .025 * Math.sin(t * 11.1 + 2.9)); } };
}

// demo: 4 views (main, desk, wide, window) without people; &view=<name> pins one camera
export async function demo(ctx) {
  const S = await build(ctx); ctx.setState('fort_office');
  const names = ['main', 'desk', 'wide', 'window'], pin = ctx.Q.get('view');
  return { dur: names.length, update(t) { const c = S.cams[pin && S.cams[pin] ? pin : names[Math.min(names.length - 1, Math.floor(t + 1e-6))]]; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); S.update(t); } };
}
