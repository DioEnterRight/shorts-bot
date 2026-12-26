// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_barracks.js: BARRACKS AT NIGHT of the fort cluster: soldiers' dormitory with bunk beds, a crate with a lantern and three stools (whispering at night), pegs with shakos, a shelf with cups, a halberd rack.
// Room 5.4 (X) x 8 (Z) x 2.8 m of cream stone blocks (sets/fort_room.js), plank ceiling on beams, stone tile floor; moonlight enters through the window in the EAST wall (x = +2.7, z = 1.2),
// the door is in the south wall (x = 1.0). The moon patch falls on the floor around (0.45, 2.7). Bunks: west row z = -1.75 / 0.4 / 2.55 (the NW corner is free for the camera),
// east row z = -2.975 and an upper bunk ready for a lying character at z = 2.925 (just past the window). Units: metres, Y up, local origin = floor centre.
// build(ctx, { origin = ORIGIN.barracks ([4200, 0, 120]), lampShadow = true }) -> { group, origin, update(t), spots, cams, lantern, crate, beds, K, room }. The set adds itself to ctx.scene;
//   no o.rot (the light state shines through the window in world axes). All light, including the lantern, lives in `group`.
//   spots (WORLD): whisperA / whisperB / whisperC (stools around the crate, yaw toward the lantern), door (in front of the door), bunkSit (sitting on the lower bunk),
//   bunk = { pos: head centre of a figure lying on the upper bunk, yaw: -pi/2 (face into the room), feet: origin of a lying card (feet), lie: [card yaw, rotation.z] }.
//   cams (WORLD [x, y, z, tx, ty, tz, fov]): main (medium wide over the crate), bunk (upper bunk detail), wide (whole room from the NW corner), wall (window wall with shakos, shelf and halberds).
//   The stools stand 12 cm behind each spot along the main camera (a seated puppet sits in front of them). Puppet cards here: castShadow false (they would throw big shadows on the walls).
// Parts (each returns { group }; origin on the floor or on the wall, +X = from the wall into the room): bunk(ctx, { seed, head, sleeper }), shako(ctx), pegRail(ctx, { n, gap, hats }), shelf(ctx, { len, n }), halberdRack(ctx, { n, gap }).
// Light state fort_barracks: the only warm light is the lantern point light (decay 2, I = 23, 1024 shadow) raised 0.58 m above the crate; the interior light is a strong blue night with a warm bounce from below.
//   The set builds ctx.envs.fort_barracks and re-centres the shadow map on itself when the state is applied. No sky (the window shows a painted night sky with the moon).
// Demo: ?m=sets/fort_barracks (4 views: main, bunk, wide, wall; &view=<name> pins one; &ls=0 no lantern shadow).
// Example: const b = await build(ctx); ctx.setState('fort_barracks'); ctx.setCam(...); b.update(t);
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as util from '../core/util.js';
import * as L from '../core/layout.js';
import { PAL, originOf, camAt } from './fort_layout.js';
import { Blocks, mats as stoneMats, FLOOR } from './fort_stone.js';
import { stoneRoom, makeEnv, windowView } from './fort_room.js';
import { handLantern } from '../props/lantern.js';
import { crate } from '../props/cellar_dress.js';
import { stool, halberd, cup } from '../props/guard_post.js';
import { ironMats } from '../props/vault_door.js';

const V3 = THREE.Vector3, PI = Math.PI, P = PAL, { lerp, sst, clamp } = util;
const V = (x, y, z) => new V3(x, y, z);
const desat = (hex, k = .14, v = 1) => { const c = new THREE.Color(hex), l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), k).multiplyScalar(v); };   // colour with reduced saturation (post raises it about x 1.34)
const M = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const prep = g => { const y = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(prep), false);
const rbox = (sx, sy, zParam, x, y, z, r = .01, seg = 3) => new RoundedBoxGeometry(sx, sy, zParam, seg, Math.min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), seg);

// ── dimensions and layout ──────────────────────────────────────────────────
export const ROOM = { w: 5.4, d: 8, h: 2.8 }, WIN = { z: 1.2, w: .8, yb: 1.2, ys: 1.66 }, DOORX = 1.0;
const BW = .86, BL = 1.95, LOW = .36, UP = 1.30, TOP = y0 => y0 + .205;                     // bunk: width, length, centre of the side rails of the lower / upper bunk, top of the straw mattress
const HERO = { z: 2.925, cx: .08, cy: .17, hz: -.625 };                                     // upper bunk for a lying figure (centre z), plane of the card (x from the bunk centre), body axis above the mattress, head (z from the centre)
export const CAMS = { main: [[-2.1, 2.1, -3.55], [.68, 1.08, -.67], 57], bunk: [[-1.5, 1.7, 1.9], [2.3, 1.6, 2.3], 40], wide: [[-1.2, 2.3, -3.85], [1.05, .9, 1.2], 62], wall: [[-.7, 1.6, 2.4], [2.7, 1.3, -.25], 48] };   // the NW corner has no bunk (room for the camera)
const CF = V(CAMS.main[1][0] - CAMS.main[0][0], 0, CAMS.main[1][2] - CAMS.main[0][2]).normalize();   // horizontal direction of the main camera
const K = V(.4, 0, -.85), SP = { whisperA: V(1.23, 0, -1.0), whisperB: V(1.13, 0, -.21), whisperC: V(.245, 0, -.045) };   // crate and the three whisperers
const LAMP_I = 23, LAMP_H = .58;                                                             // lantern point light (decay 2) and its height above the crate: raised above the lantern so the pool reaches the floor and walls and the crate top does not burn out
const WOODS = { bunk: ['#8b6746', '#80603f', '#96724e', '#7a5a3c'].map(h => desat(h)), dark: desat('#5e4631'), board: ['#9a7a5a', '#8f7052', '#a38260'].map(h => desat(h)), beam: ['#7f6046', '#876850'].map(h => desat(h)),
  trim: ['#7c5c3e', '#86654a'].map(h => desat(h)) };

// ── materials ────────────────────────────────────────────────────────────────
let _m = null;
function mats() {
  if (_m) return _m; const rnd = util.rng(4107);
  const blobs = (g, w, h, n, a, b, r0 = 30, r1 = 90) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * r1, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() > .5 ? a : b); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  // wood: grain along u (the long axis of the beam), soft painted blotches; the vertex carries the colour
  const grain = util.canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#f0eae0'; g.fillRect(0, 0, w, h); blobs(g, w, h, 26, 'rgba(255,248,232,.30)', 'rgba(96,66,40,.17)', 40, 90);
    for (let i = 0; i < 64; i++) { const y = rnd() * h, x = rnd() * w, len = 140 + rnd() * 360, a = .05 + rnd() * .11, dy = [(rnd() - .5) * 7, (rnd() - .5) * 7, (rnd() - .5) * 5]; g.strokeStyle = `rgba(70,44,24,${a})`; g.lineWidth = 1 + rnd() * 2.4;
      for (const ox of [0, -w]) { g.beginPath(); g.moveTo(x + ox, y); g.bezierCurveTo(x + ox + len * .3, y + dy[0], x + ox + len * .7, y + dy[1], x + ox + len, y + dy[2]); g.stroke(); } } }, { repeat: true });
  // straw mattress: unbleached canvas with blue-grey stripes; blanket: grey wool with two darker bands at the feet
  const tick = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#cbbfa3'; g.fillRect(0, 0, w, h); blobs(g, w, h, 18, 'rgba(236,226,202,.35)', 'rgba(120,104,80,.2)');
    for (let x = 10; x < w; x += 32) { g.fillStyle = 'rgba(96,106,128,.5)'; g.fillRect(x, 0, 5, h); g.fillStyle = 'rgba(96,106,128,.3)'; g.fillRect(x + 9, 0, 2, h); } }, { repeat: true });
  const wool = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#87888f'; g.fillRect(0, 0, w, h); blobs(g, w, h, 30, 'rgba(168,170,180,.30)', 'rgba(70,72,84,.24)', 24, 70);
    g.fillStyle = 'rgba(56,58,72,.62)'; g.fillRect(0, h * .80, w, h * .05); g.fillRect(0, h * .885, w, h * .022); });
  const door = util.canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#7b5c40'; g.fillRect(0, 0, w, h); blobs(g, w, h, 22, 'rgba(160,126,92,.28)', 'rgba(58,38,22,.26)', 30, 80);
    for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h; g.strokeStyle = `rgba(52,32,16,${.06 + rnd() * .1})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 6, y + 60 + rnd() * 160); g.stroke(); }
    for (let i = 1; i < 5; i++) { g.fillStyle = 'rgba(40,26,14,.8)'; g.fillRect(i * w / 5 - 2, 0, 4, h); g.fillStyle = 'rgba(190,150,110,.25)'; g.fillRect(i * w / 5 + 2, 0, 2, h); } }, { repeat: true });
  const S = o => new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, ...o });
  _m = { wood: S({ vertexColors: true, map: grain, roughness: .86 }), tick: S({ map: tick, roughness: .96 }), wool: S({ map: wool, roughness: 1, side: THREE.DoubleSide }), pillow: S({ color: desat('#d8d1c0', .05), roughness: .95 }),
    felt: S({ color: '#25242b', roughness: .9 }), visor: S({ color: '#1c1b21', roughness: .48 }), plume: S({ color: desat(P.crimson, .22), roughness: .85 }), door: S({ map: door, roughness: .88 }) };
  _m.wool.shadowSide = THREE.DoubleSide;
  return _m;
}

// ── wood collector: beams with a rounded edge merged into one mesh; UV along the longest axis (grain), beam colour in the vertices, worn lighter edge
class Wood {
  constructor(seed = 1) { this.parts = []; this.rnd = util.rng(seed); }
  _col(g, col, k) { const n = g.attributes.normal, cl = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const e = k * (1 + .2 * sst(.985, .8, Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))))); cl[i * 3] = col.r * e; cl[i * 3 + 1] = col.g * e; cl[i * 3 + 2] = col.b * e; }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g; }
  box(sx, sy, zParam, x, y, z, col, { r = .014, rot = null } = {}) {
    const g = new RoundedBoxGeometry(sx, sy, zParam, 2, Math.min(r, sx * .45, sy * .45, zParam * .45)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const a = sx >= sy && sx >= zParam ? 0 : (sy >= zParam ? 1 : 2), ou = this.rnd() * 9, ov = this.rnd() * 9;
    for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], m = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], d = m[0] >= m[1] && m[0] >= m[2] ? 0 : (m[1] >= m[2] ? 1 : 2);
      uv.setXY(i, q[d === a ? (a + 1) % 3 : a] / 1.7 + ou, q[d === a ? (a + 2) % 3 : 3 - a - d] / .42 + ov); }
    g.clearGroups(); this._col(g, col, .88 + this.rnd() * .24); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); g.translate(x, y, z); this.parts.push(g); return this;
  }
  add(g0, col) { const g = prep(g0); this._col(g, col, .9 + this.rnd() * .2); this.parts.push(g); return this; }
  mesh(name = 'wood') { const m = M(mergeGeometries(this.parts, false), mats().wood); m.name = name; this.parts.length = 0; return m; }
}
const pickc = (cols, rnd) => cols[Math.floor(rnd() * cols.length) % cols.length];

// ── blanket over a lying figure: s = 0 shoulders ... 1 feet (+Z axis), x = -wid/2 room side (the edge hangs over the rail) ... +wid/2 at the wall; y = 0 is the mattress top
function mound(len, wid, { seed = 1, hem = .42, H0 = .52, H1 = .3, drop = .24 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 22, 32), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), s = 1 - uv.getY(i), cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (.07 - s) / .07, (s - .93) / .07), 2)));
    const Hs = (s < hem ? lerp(H0, H0 - .03, s / hem) : lerp(H0 - .03, H1, sst(hem, hem + .24, s))) * cap, fold = .03 * (util.fbm(u * 5 + seed * 3.1, s * 8 + seed * 1.7, 3) - .5);
    let x, y;
    if (u < .12) { x = -wid / 2 - .07; y = lerp(-drop, -.02, u / .12) * cap; }
    else if (u < .2) { const k = (u - .12) / .08; x = lerp(-wid / 2 - .07, -wid / 2, k); y = lerp(-.02, .004, k); }
    else { const w = (u - .2) / .8, b = Math.pow(Math.sin(PI * clamp(w)), .5); x = -wid / 2 + w * wid; y = .004 + (Hs + fold) * b; }
    p.setXYZ(i, x, y, s * len); uv.setXY(i, u, s);
  }
  g.computeVertexNormals(); return g;
}

// ── bunk bed 0.86 x 1.95 m: long axis Z, wall at +X (tall posts and a guard rail), room side -X (low posts); head = -1 | 1 end with the pillow
//    sleeper: null | 'low' | 'up' (sleeper under a blanket) | 'hero' (upper bunk: pillow at the wall and a blanket, a card's head shows from under it)
export function bunk(ctx, { seed = 1, head = -1, sleeper = null } = {}) {
  const m = mats(), G = new THREE.Group(), W = new Wood(900 + seed), rnd = util.rng(77 + seed * 13), pc = () => pickc(WOODS.bunk, rnd), hx = BW / 2 - .045, hz = BL / 2 - .045, cloth = { tick: [], wool: [], pillow: [] }; G.name = 'bunk';
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { const H = sx > 0 ? 1.95 : UP + .1; W.box(.09, H, .09, sx * hx, H / 2, zParam * hz, pc(), { r: .02 }); }
  [LOW, UP].forEach((y0, lv) => {
    for (const sx of [-1, 1]) W.box(.04, .17, BL - .1, sx * hx, y0, 0, pc());
    for (const zParam of [-1, 1]) W.box(BW - .1, .17, .04, 0, y0, zParam * hz, pc());
    W.box(BW - .12, .03, BL - .12, 0, y0 + .03, 0, WOODS.dark);
    cloth.tick.push(rbox(BW - .15, .15, BL - .16, 0, y0 + .13, 0, .06));
    const top = TOP(y0), who = lv ? (sleeper === 'up' || sleeper === 'hero' ? sleeper : null) : (sleeper === 'low' ? sleeper : null);
    if (who === 'hero') { cloth.pillow.push(rbox(.29, .13, .42, .235, top + .05, head * -HERO.hz, .05));
      cloth.wool.push(mound(1.355, BW - .14, { seed }).applyMatrix4(new THREE.Matrix4().makeTranslation(0, top, head * .425).multiply(new THREE.Matrix4().makeScale(1, 1, -head)))); }
    else if (who) { cloth.pillow.push(rbox(.52, .11, .3, .02, top + .04, head * (BL / 2 - .28), .05));
      cloth.wool.push(mound(1.66, BW - .14, { seed: seed + lv, H0: .4, H1: .27, hem: .5 }).applyMatrix4(new THREE.Matrix4().makeTranslation(0, top, head * .76).multiply(new THREE.Matrix4().makeScale(1, 1, -head)))); }
    else { cloth.pillow.push(rbox(.52, .11, .3, .02, top + .04, head * (BL / 2 - .28), .05));
      cloth.wool.push(rbox(.81, .05, BL * .58, -.035, top + .018, -head * .33, .022), rbox(.03, .24, BL * .56, -.428, top - .085, -head * .33, .012)); }
  });
  W.box(.035, .09, BL - .1, hx, UP + .44, 0, pc());                                                              // guard rail of the upper bunk at the wall
  for (const zParam of [-1, 1]) for (const y of [LOW + .36, LOW + .64]) W.box(BW - .1, .05, .035, 0, y, zParam * hz, pc());   // rungs at the ends (ladder)
  G.add(W.mesh('bunkWood')); for (const k of Object.keys(cloth)) if (cloth[k].length) G.add(M(merge(cloth[k]), m[k]));
  return { group: G, lowY: TOP(LOW), upY: TOP(UP) };
}

// ── shako: black felt cylinder with a visor, brass badge, red plume; origin = bottom centre, front toward +Z, height 0.28 m (0.36 m with the plume)
export function shako(ctx) {
  const m = mats(), im = ironMats(), G = new THREE.Group(); G.name = 'shako';
  G.add(M(lathe([[0, 0], [.098, 0], [.103, .012], [.113, .262], [.109, .276], [.09, .282], [0, .282]]), m.felt));
  const vis = M(new THREE.CylinderGeometry(.168, .168, .012, 24, 1, false, -PI * .42, PI * .84), m.visor); vis.position.set(0, .014, 0); vis.rotation.x = .2; G.add(vis);
  G.add(M(merge([new THREE.CylinderGeometry(.038, .038, .008, 18).rotateX(PI / 2).translate(0, .15, .11), rbox(.034, .026, .008, 0, .196, .112, .004), new THREE.CylinderGeometry(.013, .015, .04, 10).translate(0, .275, .098),
    lathe([[.1035, .016], [.1065, .018], [.1075, .044], [.1045, .046]])]), im.brass));
  G.add(M(new THREE.SphereGeometry(.036, 14, 10).scale(1, 1.55, 1).translate(0, .33, .098), m.plume));
  return { group: G };
}

// ── peg rail: a lath with pegs and shakos; origin = centre of the lath on the wall, +X from the wall, lath along Z
export function pegRail(ctx, { n = 3, gap = .28, hats = n } = {}) {
  const G = new THREE.Group(), W = new Wood(311), rnd = util.rng(312); G.name = 'pegRail';
  W.box(.03, .12, n * gap + .16, .015, 0, 0, WOODS.trim[0]);
  for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * gap; W.add(new THREE.CylinderGeometry(.013, .016, .15, 10).rotateZ(-PI / 2 + .26).translate(.1, .02, z), WOODS.trim[1]);
    if (i < hats) { const s = shako(ctx); s.group.rotation.order = 'YXZ'; s.group.rotation.set(-.14 - rnd() * .08, PI / 2 + (rnd() - .5) * .5, 0); s.group.position.set(.135, -.25, z); G.add(s.group); } }
  G.add(W.mesh('pegRailWood')); return { group: G };
}

// ── shelf with tin cups; origin = centre of the board on the wall, +X from the wall
export function shelf(ctx, { len = .74, n = 3 } = {}) {
  const G = new THREE.Group(), W = new Wood(321), rnd = util.rng(322); G.name = 'shelf';
  W.box(.2, .035, len, .1, 0, 0, WOODS.trim[1]);
  for (const s of [-1, 1]) { W.box(.03, .2, .04, .015, -.1, s * len * .36, WOODS.trim[0]); W.box(.026, .21, .03, .088, -.088, s * len * .36, WOODS.trim[0], { rot: [0, 0, .75] }); }
  for (let i = 0; i < n; i++) { const c = cup(ctx); c.group.position.set(.1 + (rnd() - .5) * .03, .0175, (i - (n - 1) / 2) * len * .3 + (rnd() - .5) * .04); c.group.rotation.y = rnd() * 6.28; G.add(c.group); }
  G.add(W.mesh('shelfWood')); return { group: G };
}

// ── rack with halberds leaning on the wall; origin = wall at the floor, +X from the wall, rack along Z
export function halberdRack(ctx, { n = 3, gap = .13 } = {}) {
  const G = new THREE.Group(), W = new Wood(331), rnd = util.rng(332), wid = n * gap + .07; G.name = 'halberdRack';
  W.box(.26, .05, wid, .2, .025, 0, WOODS.trim[0]); W.box(.06, .07, wid, .11, 1.28, 0, WOODS.trim[1]); W.box(.04, .05, wid, .1, .5, 0, WOODS.trim[0]);
  for (const s of [-1, 1]) W.box(.05, 1.32, .05, .1, .66, s * (wid / 2 - .025), WOODS.trim[1]);
  for (let i = 0; i < n; i++) { const h = halberd(ctx), o = new THREE.Group(); h.group.rotation.y = PI / 2 - .45 + (rnd() - .5) * .3; o.add(h.group); o.position.set(.30, .05, (i - (n - 1) / 2) * gap); o.rotation.z = .108 + (rnd() - .5) * .012; o.rotation.x = (rnd() - .5) * .05; G.add(o); }
  G.add(W.mesh('rackWood')); return { group: G };
}

// ── set ──────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const lampShadow = o.lampShadow !== false, OR = originOf(o, 'barracks');
  const G = new THREE.Group(), B = new Blocks(5511), F = new Blocks(5512, { wear: .12 }), sm = stoneMats(), m = mats(), im = ironMats(), rnd = util.rng(5513), { w: RW, d: RD, h: RH } = ROOM, T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  G.name = 'fortBarracks'; G.position.set(...OR); ctx.scene.add(G);
  const R = stoneRoom(ctx, B, { w: RW, d: RD, h: RH, course: .3, openings: [{ wall: 'E', c: WIN.z, w: WIN.w, yb: WIN.yb, ys: WIN.ys, frame: .18, depth: .34 }, { wall: 'S', c: DOORX, w: 1.1, yb: 0, ys: 1.55, frame: .2, depth: .45 }] });
  G.add(R.group, B.mesh(sm.block)); const ow = R.openings[0], od = R.openings[1];
  // floor: large stone tiles in rows (the joints show the mortar of the shell), door threshold
  for (let j = 0; j < 13; j++) { const dz = RD / 13, z = -RD / 2 + (j + .5) * dz; let x = -RW / 2;
    while (x < RW / 2 - 1e-3) { let lx = .55 + rnd() * .5; if (RW / 2 - x - lx < .4) lx = RW / 2 - x; F.box(T(x + lx / 2, -.04 - rnd() * .006, z), lx - .02, .08, dz - .02, pickc(FLOOR, rnd), .02); x += lx; } }
  F.box(T(DOORX, -.04, RD / 2 + .24), 1.1, .08, .5, FLOOR[0], .02); G.add(F.mesh(sm.floor, 'floor'));
  // ceiling: boards along Z on six beams along X
  const W = new Wood(5514);
  for (let i = 0; i < 14; i++) { const pw = RW / 14; W.box(pw - .012, .04, RD, -RW / 2 + (i + .5) * pw, RH + .02, 0, pickc(WOODS.board, rnd), { r: .008 }); }
  for (let j = 0; j < 6; j++) W.box(RW, .26, .2, 0, RH - .13, -RD / 2 + (j + .5) * RD / 6, pickc(WOODS.beam, rnd), { r: .025 });
  G.add(W.mesh('ceiling'));
  // window: iron cross in the reveal, behind it a night sky with the moon (the moon is painted where the main camera sees it)
  const bx = RW / 2 + ow.depth * .55, cross = M(merge([rbox(.034, ow.top - ow.yb, .034, bx, (ow.top + ow.yb) / 2, WIN.z, .006), rbox(.034, .034, 2 * ow.hw, bx, ow.ys + .02, WIN.z, .006)]), im.ironDark); cross.name = 'windowCross'; G.add(cross);
  const PAD = 1.6, DIST = .5, VW = 2 * ow.hw + 2 * PAD, VH = ow.top - ow.yb + 2 * PAD, cm = V(...CAMS.main[0]), sM = (RW / 2 + ow.depth + DIST - cm.x) / (ow.center.x - cm.x);
  const mu = .5 + (cm.z + sM * (ow.center.z - cm.z) - .1 - ow.center.z) / VW, mv = .5 + (cm.y + sM * (ow.center.y - cm.y) + .14 - ow.center.y) / VH;
  const sky = util.canvasTex(1024, 1024, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d1740'); gr.addColorStop(.55, '#22388a'); gr.addColorStop(1, '#3a56a4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sr = util.rng(808); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(226,236,255,${.35 + sr() * .6})`; g.beginPath(); g.arc(sr() * w, sr() * h, .8 + sr() * 1.6, 0, 6.2832); g.fill(); }
    const x = mu * w, y = (1 - mv) * h, r = .17 / VW * w, hl = g.createRadialGradient(x, y, r * .6, x, y, r * 4.2); hl.addColorStop(0, 'rgba(170,200,255,.55)'); hl.addColorStop(1, 'rgba(120,160,255,0)'); g.fillStyle = hl; g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    g.fillStyle = '#f2f5ff'; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.fillStyle = 'rgba(176,196,236,.5)'; for (const [dx, dy, k] of [[-.3, -.2, .26], [.25, .3, .2], [.1, -.42, .14]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, k * r, 0, 6.2832); g.fill(); } });
  G.add(windowView(ctx, ow, sky, { gain: .95, pad: PAD, dist: DIST }));
  // door: closed wooden leaf with an arched top, two wrought bands and a ring
  const hw = od.hw - .006, ds = new THREE.Shape(); ds.moveTo(-hw, 0); ds.lineTo(hw, 0); ds.lineTo(hw, od.ys); ds.absarc(0, od.ys, hw, 0, PI, false); ds.lineTo(-hw, 0);
  m.door.map.repeat.set(1 / (2 * hw), 1 / od.top); m.door.map.offset.set(.5, 0);
  const leaf = M(new THREE.ExtrudeGeometry(ds, { depth: .06, bevelEnabled: false, curveSegments: 20 }), m.door); leaf.position.set(DOORX, 0, RD / 2 + .2); leaf.name = 'doorLeaf'; G.add(leaf);
  G.add(M(merge([rbox(2 * hw - .08, .08, .02, DOORX, .42, RD / 2 + .192, .006), rbox(2 * hw - .08, .08, .02, DOORX, 1.38, RD / 2 + .192, .006), new THREE.TorusGeometry(.055, .011, 8, 20).translate(DOORX - .36, .98, RD / 2 + .185)]), im.ironDark));
  // bunks: west row (wall at -X, turned by pi) and east row; the bunk for a lying figure is just past the window
  const beds = []; [['W', -1.75, 1, 'low'], ['W', .4, 2, null], ['W', 2.55, 3, 'up'], ['E', -2.975, 4, 'low'], ['E', HERO.z, 5, 'hero']].forEach(([side, z, seed, sleeper]) => {
    const b = bunk(ctx, { seed, sleeper }), e = side === 'E'; b.group.position.set((e ? 1 : -1) * (RW / 2 - BW / 2 - .015), 0, z); b.group.rotation.y = e ? 0 : PI; b.side = side; G.add(b.group); beds.push(b); });
  const hb = beds[4].group.position, hy = TOP(UP) + HERO.cy, hat = shako(ctx); hat.group.rotation.order = 'YXZ'; hat.group.rotation.set(-.1, -2.43, .06); hat.group.position.set(hb.x + BW / 2 - .045, 1.75, hb.z - BL / 2 + .045); G.add(hat.group);   // shako on the post of that bunk
  // wall by the window: peg rail with shakos, a shelf with cups below it, a halberd rack beside
  const onE = (o, y, z) => { o.group.position.set(RW / 2 - .012, y, z); o.group.rotation.y = PI; G.add(o.group); return o; };
  onE(pegRail(ctx, { n: 3 }), 1.97, -.22); onE(shelf(ctx, { len: .74, n: 3 }), 1.3, -.22); onE(halberdRack(ctx, { n: 3 }), 0, .39);
  // crate with the lantern and a cup, three stools
  const cr = crate(ctx, .7); cr.group.position.copy(K); cr.group.rotation.y = .49; cr.group.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(.72); } }); G.add(cr.group);
  const lan = handLantern(ctx, { I: LAMP_I }), ly = .7 * .78; lan.group.position.set(K.x + .04, ly, K.z - .02); lan.light.decay = 2; lan.light.position.y = LAMP_H; lan.light.color.setRGB(1, .70, .42); G.add(lan.group);
  if (lampShadow) { const s = lan.light.shadow; lan.light.castShadow = true; s.mapSize.set(1024, 1024); s.bias = -.004; s.normalBias = .03; s.camera.near = .1; s.camera.far = 12; s.radius = 4; }
  const mug = cup(ctx); mug.group.position.set(K.x - .2, ly, K.z + .13); mug.group.rotation.y = 2.2; G.add(mug.group);
  for (const k of Object.keys(SP)) { const s = stool(ctx); s.group.position.copy(SP[k]).addScaledVector(CF, .12); s.group.rotation.y = rnd() * 6.28; G.add(s.group); }
  // diffuse light: blue night (cool above, warm bounce from the floor lit by the lantern below), a soft spot from the window
  ctx.envs.fort_barracks = makeEnv(ctx, { top: [.29, .43, .86], mid: [.44, .55, .94], bot: [.68, .60, .52], glints: [{ dir: [1, .3, .15], col: [.5, .7, 1], k: 1.1 }] });
  const yawTo = p => Math.atan2(K.x - p.x, K.z - p.z), spots = Object.fromEntries(Object.keys(SP).map(k => [k, { pos: SP[k].clone(), yaw: yawTo(SP[k]) }]));
  spots.bunk = { pos: V(hb.x + HERO.cx, hy, hb.z + HERO.hz), yaw: -PI / 2, feet: V(hb.x + HERO.cx, hy, hb.z + HERO.hz + 1.47), lie: [-PI / 2, PI / 2] };
  spots.bunkSit = { pos: V(hb.x - BW / 2 - .02, TOP(LOW) - .515, hb.z + .2), yaw: -PI / 2 }; spots.door = { pos: V(DOORX, 0, RD / 2 - .75), yaw: PI };
  // the state of this room: shadow map on the room, no sky dome
  const onState = name => { if (name !== 'fort_barracks') return; ctx.setShadowCenter(OR[0], OR[2]); ctx.defaultDome.visible = false; };
  ctx.onState.push(onState); if (ctx.state().replace(/_in$/, '') === 'fort_barracks') onState('fort_barracks');
  for (const s of Object.values(spots)) { s.pos.add(G.position); if (s.feet) s.feet.add(G.position); }
  return { group: G, origin: OR, spots, cams: Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, camAt(OR, v)])), lantern: lan, crate: cr, beds, K: K.clone().add(G.position), room: R,
    update(t) { lan.set((L.STATES.fort_barracks.lamps ?? 1) * (1 + .035 * Math.sin(t * 9.1) + .025 * Math.sin(t * 23.7 + 1.3))); } };
}

// demo: 4 views (main, bunk, wide, wall) without people; &view=<name> pins one camera; &ls=0 switches the lantern shadow off
export async function demo(ctx) {
  const S = await build(ctx, { lampShadow: ctx.Q.get('ls') !== '0' }); ctx.setState('fort_barracks');
  const names = ['main', 'bunk', 'wide', 'wall'], pin = ctx.Q.get('view');
  return { dur: names.length, update(t) { const c = S.cams[pin && S.cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))]]; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); S.update(t); } };
}
