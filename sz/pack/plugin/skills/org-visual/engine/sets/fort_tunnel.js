// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_tunnel.js: VAULTED TUNNEL under an old fortress with the heavy VAULT DOOR at its end (hero interior of the fort cluster).
// A barrel vault of real stone blocks with ribs on pilasters, side walls with stone benches, paving with a worn path, the end wall with the door (props/vault_door.js),
// a guard niche in the right wall (brazier, kettle, tally marks), a slanted air shaft in the vault with a beam of light (the engine sun = light from the shaft), wall lanterns
// (props/lantern.js), stores by the stairs (props/cellar_dress.js), a guard post (props/guard_post.js), a letter nailed to the rock behind the door (props/old_key.js),
// and at the far end an arch with stairs up to a sunlit courtyard. Everything is closed by a mortar shell, so only the shaft and the stair door let light in.
// Units: metres, Y up. Local axes: door in the plane z = 0, the tunnel runs to +Z (18 m), stairs to z = 22.9; x = -2..+2, vault apex 4 m (sets/fort_layout.js TUN, DOOR, STAIRS).
// build(ctx, { origin = ORIGIN.tunnel ([4200, 0, 0]), daySun = 34, extra = true }) -> { group, origin, door, lamps, brazier, stool, blanket, cup, kettle, letter, key, handLantern, cams, marks, at(x, y, z),
//   set({ open, bolts: [k, k, k], rockSide, key, lantern }), setRockSide(on), shadowAt(), update(t) }. The set adds itself to ctx.scene. No o.rot: the light states shine through
//   the shaft in world axes. cams = named WORLD cameras [x, y, z, tx, ty, tz, fov]: wide, reverse, niche, open, medium, side, rockSide, stairs.
//   set(): open 0..1 = door leaf, bolts = three bolts (1 locked), rockSide = view from the rock side (rock hidden, cave funnel shown), key = keyhole 0..2 with the old key in it (null = none),
//   lantern = { pos: [x, y, z] local, rot: [x, y, z], k } hand lantern on the floor or in a hand (null = none). extra = added dressing (halberd, crate, sacks). PUPPET_KEY[state] = key / ambient colours for puppet cards (ctx.key).
// Light states: fort_tunnel (day: cool shaft beam + warm lanterns), fort_tunnel_night (moon beam, lanterns low), fort_tunnel_crowd (brighter, for many people with lanterns).
//   The set builds their environment light (ctx.envs) and re-centres the shadow map on itself when one of them is applied. No sky.
// Demo: ?m=sets/fort_tunnel (4 sheet views: wide, niche, reverse, open with rock) · &all=1 the 9 original views (wide, medium, side, reverse, night, open, rock side, stairs, niche) · &view=<name>.
// Example: const t = await build(ctx); ctx.setState('fort_tunnel'); t.set({ bolts: [0, 0, 1], key: 2 }); ctx.setCam(...t.cams.wide.slice(0, 3), t.cams.wide.slice(3, 6), t.cams.wide[6]);
import * as THREE from 'three';
import * as util from '../core/util.js';
import * as L from '../core/layout.js';
import { TUN, DOOR, SHAFT, NICHE, STAIRS, VAULT_N, LAMPS, P as MARKS, PAL, ORIGIN, originOf, camAt } from './fort_layout.js';
import { Blocks, wall, vault, ring, archPanel, mats as stoneMats, STONE, FLOOR, LEDGE, C } from './fort_stone.js';
import * as Door from '../props/vault_door.js';
import { wallLantern, handLantern, additive } from '../props/lantern.js';
import { placeAll as placeDress } from '../props/cellar_dress.js';
import { beam as lightBeam } from './fort_light.js';
import * as Post from '../props/guard_post.js';
import * as Key from '../props/old_key.js';

const PI = Math.PI, V3 = THREE.Vector3, T = TUN, D = DOOR, S = SHAFT, NI = NICHE, ST = STAIRS, NV = VAULT_N;
const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), nX = new V3(-1, 0, 0), nZ = new V3(0, 0, -1);
const I = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), { sst, lerp } = util;
const RIB = PAL.rib.map(C);
const DA = PI / NV, SA0 = S.course * DA, SA1 = (S.course + 1) * DA;                    // angles of the shaft on the vault
const vp = (a, z, r = T.R) => new V3(r * Math.cos(a), T.spring + r * Math.sin(a), z);   // point on the vault

// ── mortar shell: closes the tunnel and the stairwell from outside (shadow of the shaft light) and is the dark mass in the joints between the blocks ─
function shell(sm) {
  const pos = [], idx = [], quad = (a, b, c, d) => { const i = pos.length / 3; for (const p of [a, b, c, d]) pos.push(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const hl = T.hw + .2, hr = T.hw + .52, Rb = T.R + .2, y0 = -.14, zA = -.62, zB = T.z1 + .25, nz = Math.round((zB - zA) / .4), NA = 44;
  for (let k = 0; k < nz; k++) {
    const za = zA + (zB - zA) * k / nz, zb = zA + (zB - zA) * (k + 1) / nz, zm = (za + zb) / 2;
    quad([-hl, y0, za], [hr, y0, za], [hr, y0, zb], [-hl, y0, zb]); quad([hr, y0, za], [hr, T.spring, za], [hr, T.spring, zb], [hr, y0, zb]); quad([-hl, y0, zb], [-hl, T.spring, zb], [-hl, T.spring, za], [-hl, y0, za]);
    quad([Rb, T.spring, za], [hr, T.spring, za], [hr, T.spring, zb], [Rb, T.spring, zb]);
    for (let j = 0; j < NA; j++) { const a0 = PI * j / NA, a1 = PI * (j + 1) / NA, am = (a0 + a1) / 2;
      if (zm > S.z0 && zm < S.z1 && am > SA0 && am < SA1) continue;   // shaft opening
      quad(vp(a0, za, Rb), vp(a1, za, Rb), vp(a1, zb, Rb), vp(a0, zb, Rb)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const G = new THREE.Group(), add = (geo, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, sm.mortar); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  add(g);
  add(new THREE.PlaneGeometry(6, 6.6), 0, 3, zA).name = 'shellNorth';                                                                                   // north end (behind the rock)
  add(archPanel({ x0: -3, x1: 3, y0: y0, y1: 6.4, hw: ST.w / 2 + .06, yb: y0, ys: ST.ys }), 0, 0, zB);                              // south end with the opening to the stairs
  const sx = ST.w / 2 + .25, sy = 6.15, z1 = ST.zEnd + .42, zl = z1 - zB;                                                           // stair shaft
  add(new THREE.PlaneGeometry(zl, sy - y0), -sx, (sy + y0) / 2, (zB + z1) / 2, PI / 2); add(new THREE.PlaneGeometry(zl, sy - y0), sx, (sy + y0) / 2, (zB + z1) / 2, -PI / 2);
  const top = add(new THREE.PlaneGeometry(2 * sx, zl), 0, sy, (zB + z1) / 2); top.rotation.x = PI / 2; const bot = add(new THREE.PlaneGeometry(2 * sx, zl), 0, y0, (zB + z1) / 2); bot.rotation.x = -PI / 2;
  const ly = ST.n * ST.riser; add(archPanel({ x0: -sx, x1: sx, y0: y0, y1: sy, hw: ST.doorW / 2 + .03, yb: ly, ys: ly + ST.doorYs }), 0, 0, z1);    // end wall with the door to the courtyard
  return G;
}

// tally marks scratched into the stone (strokes in fives)
function tallyTex(n = 31) {
  return util.canvasTex(512, 512, (g, w, h) => { const rnd = util.rng(77); g.lineCap = 'round';
    const mark = (x, y, i) => { const j = () => (rnd() - .5) * 5; for (const [col, lw, o] of [['rgba(255,244,214,.5)', 5, 2.5], ['rgba(86,66,40,.85)', 5, 0]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      if (i % 5 === 4) { g.moveTo(x - 64 + j(), y + 34 + o); g.lineTo(x + 8 + j(), y - 30 + o); } else { g.moveTo(x + j(), y - 34 + o); g.lineTo(x + j(), y + 34 + o); } g.stroke(); } };
    for (let i = 0; i < n; i++) { const grp = Math.floor(i / 5), k = i % 5, gx = 60 + (grp % 4) * 112, gy = 70 + Math.floor(grp / 4) * 112; mark(gx + (k === 4 ? 64 : k * 16), gy, i); } });
}

// view through the door at the top of the stairs: sky, sunlit wall, a tower
function outsideTex() {
  return util.canvasTex(512, 640, (g, w, h) => { const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#4f93e6'); sky.addColorStop(.6, '#a9d0f6'); sky.addColorStop(1, '#e8f3ff'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; for (const [x, y, r] of [[60, 330, 42], [110, 318, 54], [165, 336, 40], [250, 250, 30], [286, 242, 38]]) { g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
    g.fillStyle = '#e9dcbc'; g.fillRect(0, h * .66, w, h * .34); g.fillStyle = '#d9c9a4'; for (let i = 0; i < 9; i++) g.fillRect(i * 64 - 10, h * .66 - 34, 38, 36);
    g.fillStyle = '#e4d6b4'; g.fillRect(330, h * .30, 120, h * .40); g.fillStyle = '#6f84a6'; g.beginPath(); g.moveTo(312, h * .30); g.lineTo(390, h * .10); g.lineTo(468, h * .30); g.closePath(); g.fill(); });
}

export async function build(ctx, o = {}) {
  const { scene } = ctx, G = new THREE.Group(), sm = stoneMats(), OR = originOf(o, 'tunnel'); G.name = 'fortTunnel'; G.position.set(...OR); scene.add(G);
  G.add(shell(sm));
  const B = new Blocks(101), BF = new Blocks(202, { r: .009, wear: -.10 });   // B = walls and vault, BF = paving and stairs

  // ── side walls (the right one with an opening for the niche), benches with a cover slab ─
  const nz0 = NI.z - NI.w / 2 - NI.frame - .01, nz1 = NI.z + NI.w / 2 + NI.frame + .01;
  const tc = new THREE.Color(), grime = (c, rnd) => tc.copy(STONE[Math.floor(rnd() * STONE.length)]).multiplyScalar(1 - .13 * sst(.55, .05, c.y) - .10 * sst(3.0, 4.0, c.y)).clone();   // bottom course darker (damp), top of the vault darker (soot)
  wall(B, { O: new V3(-T.hw, 0, T.z1), V: Y, N: X, Lu: T.z1, Lv: T.spring, cols: grime });
  wall(B, { O: new V3(T.hw, 0, 0), V: Y, N: nX, Lu: T.z1, Lv: T.spring, cols: grime, cut: (v0, v1) => (v1 > .40 && v0 < 1.99 ? [[0, nz0], [nz1, T.z1]] : [[0, T.z1]]) });
  for (const [O, N] of [[new V3(-T.hw + T.ledgeD, 0, T.z1), X], [new V3(T.hw - T.ledgeD, 0, 0), nX]]) {
    wall(B, { O, V: Y, N, Lu: T.z1, Lv: T.ledgeH - .08, course: T.ledgeH - .08, len: [.95, 1.5], depth: T.ledgeD, cols: LEDGE, r: .026, jit: .006 });
    wall(B, { O: O.clone().addScaledVector(N, .035).setY(T.ledgeH - .08), V: Y, N, Lu: T.z1, Lv: .08, course: .08, len: [.9, 1.7], depth: T.ledgeD + .035, cols: STONE, r: .018, jit: .003 });
  }
  // ── vault (course SHAFT.course has the shaft opening) and ribs on pilasters with a base ─
  vault(B, { cy: T.spring, R: T.R, z0: 0, z1: T.z1, n: NV, len: [.42, .74], gap: .016, cols: grime, splits: i => (i === S.course ? [[0, S.z0], [S.z1, T.z1]] : [[0, T.z1]]) });
  for (const zr of T.ribs) {
    ring(B, { cy: T.spring, rIn: T.R - T.ribT, rOut: T.R + .12, n: 11, z: zr - T.ribW / 2, depth: T.ribW, bevel: .022, cols: RIB });
    for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) B.box(I(s * (T.hw - T.ribT / 2 + .06), T.ledgeH + .36 * (k + .5), zr), T.ribT + .12, .36 - .014, T.ribW - .02, RIB[(k + (s > 0 ? 2 : 0)) % RIB.length], .022);
      B.box(I(s * (T.hw - T.ribT / 2 + .03), T.spring - .05, zr), T.ribT + .18, .19, T.ribW + .09, RIB[2], .026); }
  }
  // ── front wall with the door (the courses are cut around the door opening and trimmed by the vault) ─
  const cyD = D.sill + D.ys, endCut = (cy, hwO, rO, lo = 0) => (v0, v1) => { const y0 = v0 + lo;
    const hv = y0 <= T.spring ? T.hw : Math.min(T.hw, Math.sqrt(Math.max(0, (T.R + .3) ** 2 - (y0 - T.spring) ** 2))); if (hv <= 0) return [];
    const d = y0 - cy, ho = y0 < cy ? hwO : (d < rO ? Math.sqrt(rO * rO - d * d) : 0);
    return ho > 0 ? [[T.hw - hv, T.hw - ho], [T.hw + ho, T.hw + hv]] : [[T.hw - hv, T.hw + hv]]; };
  wall(B, { O: new V3(-T.hw, 0, 0), V: Y, N: Z, Lu: 2 * T.hw, Lv: T.apex, cols: grime, cut: endCut(cyD, D.w / 2 + .05, D.r + .05) });
  // ── south wall with the arch to the stairs ─
  wall(B, { O: new V3(T.hw, 0, T.z1), V: Y, N: nZ, Lu: 2 * T.hw, Lv: T.apex, cut: endCut(ST.ys, ST.w / 2 + .05, ST.w / 2 + .05) });
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) B.box(I(s * (ST.w / 2 + .16 + (k % 2 ? .05 : 0)), ST.ys / 5 * (k + .5), T.z1 + .18), .32 + (k % 2 ? .10 : 0), ST.ys / 5 - .016, .5, STONE[(k + 1) % STONE.length], .022);
  ring(B, { cy: ST.ys, rIn: ST.w / 2, rOut: ST.w / 2 + .32, n: 9, z: T.z1 - .07, depth: .5, bevel: .022 });

  // ── guard niche: sill, jambs, arch, filling above the arch, inside; tally marks on the back wall ─
  const nxF = T.hw, nd = NI.depth, Mn = new THREE.Matrix4().makeBasis(Z, Y, nX).setPosition(0, 0, NI.z);   // arch in the wall plane: local X -> +Z, local Z -> -X
  B.box(I(nxF + .10, (T.course + NI.sill) / 2, NI.z), .34, NI.sill - T.course - .01, nz1 - nz0 - .016, C(PAL.ledge[0]), .024);
  B.box(I(nxF + nd / 2 + .13, .62, NI.z), nd - .2, .20, NI.w + .1, C(PAL.stone[3]), .01);
  for (const s of [-1, 1]) B.box(I(nxF + .13, (NI.sill + NI.ys) / 2, NI.z + s * (NI.w / 2 + NI.frame / 2)), .26, NI.ys - NI.sill - .012, NI.frame - .012, STONE[s > 0 ? 1 : 4], .02);
  ring(B, { cy: NI.ys, rIn: NI.w / 2, rOut: NI.w / 2 + NI.frame, n: 5, z: -(nxF + .26), depth: .28, bevel: .018, M: Mn });
  ring(B, { cy: NI.ys, rIn: NI.w / 2, rOut: NI.w / 2 + .12, n: 5, z: -(nxF + nd), depth: nd - .25, bevel: .012, M: Mn, cols: [C(PAL.stone[3]), C(PAL.stone[1])] });
  { const hw2 = NI.w / 2 + NI.frame + .005, sp = new THREE.Shape(); sp.moveTo(-hw2, NI.ys); sp.lineTo(-hw2, T.spring - .008); sp.lineTo(hw2, T.spring - .008); sp.lineTo(hw2, NI.ys); sp.lineTo(hw2 - .03, NI.ys); sp.absarc(0, NI.ys, hw2 - .03, 0, PI, false); sp.closePath();
    const g = new THREE.ExtrudeGeometry(sp, { depth: .26 - .036, bevelEnabled: true, bevelThickness: .018, bevelSize: .018, bevelOffset: -.018, bevelSegments: 2, curveSegments: 24 });
    B.add(g, Mn.clone().multiply(I(0, 0, -(nxF + .26) + .018)), C(PAL.stone[0])); }
  for (const s of [-1, 1]) B.box(I(nxF + .26 + (nd - .26) / 2, (NI.sill + NI.ys) / 2, NI.z + s * (NI.w / 2 + .05)), nd - .26, NI.ys - NI.sill, .1, C(PAL.stone[3]), .008);
  B.box(I(nxF + nd + .03, 1.2, NI.z), .06, 1.2, NI.w + .2, C(PAL.stone[2]), .008);
  const tally = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: tallyTex(), roughness: .95, polygonOffset: true, polygonOffsetFactor: -2 })));
  tally.position.set(nxF + nd - .004, 1.22, NI.z); tally.rotation.y = -PI / 2; tally.receiveShadow = true; G.add(tally);

  // ── paving with a worn path ─
  const pathCol = C(PAL.floorPath), tmp = new THREE.Color();
  wall(BF, { O: new V3(T.hw, 0, 0), V: Z, N: Y, Lu: 2 * T.hw, Lv: T.z1 + .3, course: .82, len: [.6, 1.05], depth: .14, gap: .02, jit: .004,
    cols: (c, rnd) => tmp.copy(FLOOR[Math.floor(rnd() * FLOOR.length)]).lerp(pathCol, .62 * sst(1.05, .3, Math.abs(c.x))).clone() });

  { const grout = new THREE.Mesh(new THREE.PlaneGeometry(2 * T.hw, T.z1 + .3), sm.mortar); grout.rotation.x = -PI / 2; grout.position.set(0, -.016, (T.z1 + .3) / 2); grout.receiveShadow = true; G.add(grout); }   // grout just below the paving face (the lit sides of the slabs do not show in the joints)

  // ── stairs and stairwell: 12 steps, walls, vault, landing, wall with the door to the courtyard ─
  const ly = ST.n * ST.riser, zs = ST.z0, zE = ST.zEnd;
  for (let i = 0; i < ST.n; i++) BF.box(I(0, (i + .5) * ST.riser, zs + (i + .5) * ST.tread + .01), ST.w - .02, ST.riser, ST.tread + .02, FLOOR[(i * 3) % FLOOR.length].clone().lerp(pathCol, .35), .016);
  BF.box(I(0, ly - .09, zs + ST.n * ST.tread + (zE - zs - ST.n * ST.tread) / 2 + .2), ST.w - .02, .18, zE - zs - ST.n * ST.tread + .4, pathCol, .016);
  wall(B, { O: new V3(-ST.w / 2, 0, zE), V: Y, N: X, Lu: zE - T.z1 - .3, Lv: ST.cy });
  wall(B, { O: new V3(ST.w / 2, 0, T.z1 + .3), V: Y, N: nX, Lu: zE - T.z1 - .3, Lv: ST.cy });
  vault(B, { cy: ST.cy, R: ST.w / 2, z0: T.z1 + .3, z1: zE, n: 7, len: [.4, .7], gap: .016 });
  const cyT = ly + ST.doorYs, rT = ST.doorW / 2;
  wall(B, { O: new V3(ST.w / 2, ly, zE), V: Y, N: nZ, Lu: ST.w, Lv: ST.cy + ST.w / 2 - ly, cut: (v0, v1) => { const y0 = v0 + ly, hv = y0 <= ST.cy ? ST.w / 2 : Math.sqrt(Math.max(0, (ST.w / 2 + .3) ** 2 - (y0 - ST.cy) ** 2)); if (hv <= 0) return [];
    const h2 = Math.min(hv, ST.w / 2), d = y0 - cyT, ho = y0 < cyT ? rT + .05 : (d < rT + .05 ? Math.sqrt((rT + .05) ** 2 - d * d) : 0); return ho > 0 ? [[ST.w / 2 - h2, ST.w / 2 - ho], [ST.w / 2 + ho, ST.w / 2 + h2]] : [[ST.w / 2 - h2, ST.w / 2 + h2]]; } });
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.box(I(s * (rT + .14), ly + ST.doorYs / 4 * (k + .5), zE + .13), .28, ST.doorYs / 4 - .016, .4, STONE[(k + 2) % STONE.length], .02);
  ring(B, { cy: cyT, rIn: rT, rOut: rT + .28, n: 7, z: zE - .07, depth: .4, bevel: .02 });
  const stone = B.mesh(sm.block, 'tunnelStone'), floor = BF.mesh(sm.floor, 'tunnelFloor'); G.add(stone, floor);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.5), ctx.screenMaterial(outsideTex(), { gain: 1.5 })); outside.position.set(0, ly + 1.9, zE + 1.7); outside.rotation.y = PI; G.add(outside);

  // ── door ─
  const door = await Door.build(ctx); G.add(door.group);
  placeDress(ctx, G);
  // ── guard post (props/guard_post.js): stool, blanket and cup by the door, brazier with a kettle in the niche; a letter nailed to the rock behind the door (props/old_key.js) ─
  const put = (o, x, y, z, ry = 0) => { o.group.position.set(x, y, z); o.group.rotation.y = ry; G.add(o.group); return o; };
  const stool = put(Post.stool(ctx, { legs: 4 }), ...MARKS.stool.pos, .5), blanket = put(Post.blanket(ctx), ...MARKS.blanket.pos, 1.25), cup = put(Post.cup(ctx), MARKS.blanket.pos[0] - .42, 0, MARKS.blanket.pos[2] - .2, 2.2);
  const bz = put(Post.brazier(ctx, { I: .9 }), T.hw + .235, NI.sill, NI.z - .11), kettle = put(Post.kettle(ctx), T.hw + .2, NI.sill, NI.z + .27, 2.6);
  const letter = Key.letter(ctx); letter.group.position.set(...MARKS.letter.pos); G.add(letter.group);
  // extra dressing (o.extra !== false; not in the original episode): the guard's halberd leaning on the right wall by the door, a crate, a barrel and a sack by the left bench
  if (o.extra !== false) {
    const hb = Post.halberd(ctx), hold = new THREE.Group(); hb.group.rotation.y = PI * .85; hold.add(hb.group); hold.position.set(T.hw - T.ledgeD + .07, T.ledgeH, .78); hold.rotation.z = -.115; G.add(hold);
    const { crate, sack, barrel } = await import('../props/cellar_dress.js'); put(crate(ctx, .5), -1.36, 0, 1.6, .25); put(barrel(ctx), -1.3, 0, 2.45, 1.3); put(sack(ctx), -T.hw + .2, T.ledgeH, 1.85, .4);
  }

  // ── air shaft: surround, grate, glowing shaft walls and its mouth; light beam and dust in it ─
  const dir = S.dir.clone(), c1 = vp(SA0, S.z0), c2 = vp(SA1, S.z0), c3 = vp(SA1, S.z1), c4 = vp(SA0, S.z1), ext = dir.clone().multiplyScalar(S.len);
  { const pos = [], col = [], idx = [], hi = [3.4, 4.2, 5.2], lo = [.55, .62, .70], q = (a, b) => { const i = pos.length / 3, a2 = a.clone().add(ext), b2 = b.clone().add(ext);
      for (const [p, c] of [[a, lo], [b, lo], [b2, hi], [a2, hi]]) { pos.push(p.x, p.y, p.z); col.push(...c); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    q(c1, c2); q(c2, c3); q(c3, c4); q(c4, c1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const tube = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, map: sm.paint })); tube.name = 'shaftTube'; G.add(tube);
    const capG = new THREE.BufferGeometry().setFromPoints([c1, c2, c3, c4].map(p => p.clone().add(ext))); capG.setIndex([0, 1, 2, 0, 2, 3]);
    const cap = new THREE.Mesh(capG, new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 6.6, 8.0), side: THREE.DoubleSide })); cap.name = 'shaftCap'; G.add(cap); G.userData.shaft = { tube, cap }; }
  { const iron = Door.ironMats().ironDark, bars = [], mid = z => vp((SA0 + SA1) / 2, z, T.R * Math.cos(DA / 2) + .02), ch = c1.clone().sub(c2), len = ch.length(), q = new THREE.Quaternion().setFromUnitVectors(Y, ch.clone().normalize());
    for (let k = 1; k < 7; k++) { const z = lerp(S.z0, S.z1, k / 7), g = new THREE.CylinderGeometry(.017, .017, len + .06, 8); g.applyQuaternion(q); const m = mid(z); g.translate(m.x, m.y, m.z); bars.push(g); }
    for (const p of [c1, c2]) { const g = new THREE.CylinderGeometry(.02, .02, S.z1 - S.z0 + .08, 8).rotateX(PI / 2); const m = p.clone().lerp(mid(S.z0), .08); g.translate(m.x, m.y + .0, (S.z0 + S.z1) / 2); bars.push(g); }
    const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js'); const grate = new THREE.Mesh(mergeGeometries(bars, false), iron); grate.castShadow = true; grate.name = 'grate'; G.add(grate); }
  const beamU = { k: { value: .5 }, col: { value: new THREE.Color(.62, .80, 1.0) }, time: ctx.U.time };
  const BL = (T.spring + T.R) / dir.y + .25, down = dir.clone().multiplyScalar(-BL);
  { const pos = [], uv = [], idx = [], q = (a, b) => { const i = pos.length / 3; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [b.clone().add(down), 1, 1], [a.clone().add(down), 0, 1]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const ins = (p, o) => p.clone().lerp(o, .06); q(ins(c1, c3), ins(c2, c4)); q(ins(c2, c4), ins(c3, c1)); q(ins(c3, c1), ins(c4, c2)); q(ins(c4, c2), ins(c1, c3));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const beam = new THREE.Mesh(g, additive(new THREE.ShaderMaterial({ uniforms: beamU, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV, vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float k, time; uniform vec3 col; varying vec2 vUv; varying vec3 vN, vV, vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float edge = smoothstep(0., .34, vUv.x) * smoothstep(1., .66, vUv.x);
          float along = mix(1., .42, vUv.y) * smoothstep(0., .04, vUv.y); float dust = .72 + .5 * n(vec2(vW.x * 5. + vW.z * 2.3, vW.y * 1.3 - time * .05));
          gl_FragColor = vec4(col * k * face * edge * along * dust, 1.); }` })));
    beam.renderOrder = 4; beam.name = 'beam'; G.add(beam); }
  const NM = 110, mrnd = util.rng(909), motes = Array.from({ length: NM }, () => [mrnd(), mrnd(), mrnd(), .6 + mrnd() * .8, mrnd() * 6.28]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NM * 3), 3));
  const dot = util.canvasTex(32, 32, (g, w, h) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const moteMat = additive(new THREE.PointsMaterial({ map: dot, size: .028, sizeAttenuation: true, color: new THREE.Color(.9, 1.1, 1.4), opacity: .8 })), points = new THREE.Points(mg, moteMat); points.frustumCulled = false; points.renderOrder = 5; G.add(points);
  const e1 = c2.clone().sub(c1), e2 = c4.clone().sub(c1);

  // ── wall lanterns, brazier in the niche (light), daylight from the stairs ─
  const lamps = LAMPS.map(([side, z], i) => { const l = wallLantern(ctx, { shadow: i < 3, I: 2.0 }); l.group.position.set(side * (T.hw - .012), 2.28, z); l.group.rotation.y = side < 0 ? 0 : PI; G.add(l.group); return l; });
  const stairLamp = wallLantern(ctx, { I: 1.8 }); stairLamp.group.position.set(-ST.w / 2 + .012, 3.5, 20.2); G.add(stairLamp.group); lamps.push(stairLamp);
  const stairLamp2 = wallLantern(ctx, { I: 1.6 }); stairLamp2.group.position.set(ST.w / 2 - .012, 2.5, 19.0); stairLamp2.group.rotation.y = PI; G.add(stairLamp2.group); lamps.push(stairLamp2);
  // daylight from the courtyard door: sun through the door (a spot light far outside = almost parallel rays, the shadow cuts the door shape onto the stairs) + weak bounce from the lit steps
  const DAY = new V3(-.09, .60, .79).normalize(), dc = new V3(0, ly + 1.2, zE);
  const daySun = new THREE.SpotLight(new THREE.Color(1, .92, .78), 9, 0, .13, .35, 0); const DSI = o.daySun ?? 34; daySun.position.copy(dc).addScaledVector(DAY, 16); daySun.target.position.copy(dc); G.add(daySun, daySun.target);
  daySun.castShadow = true; daySun.shadow.mapSize.set(2048, 2048); daySun.shadow.bias = -.0006; daySun.shadow.normalBias = .02; daySun.shadow.camera.near = 8; daySun.shadow.camera.far = 30;
  const dayFill = new THREE.PointLight(new THREE.Color(1, .93, .82), 2.2, 0, 1.8); dayFill.position.set(0, 1.9, 20.6); G.add(dayFill);
  // beam of daylight from the courtyard door down onto the stairs (depth at the end of the tunnel)
  const stairBeam = lightBeam(ctx, { quad: [new V3(-.68, ly + .05, zE - .06), new V3(.68, ly + .05, zE - .06), new V3(.68, ly + 2.3, zE - .06), new V3(-.68, ly + 2.3, zE - .06)], travel: DAY.clone().negate(), len: 6.2, col: [1, .90, .72], k: .30, soft: .3, fade: .3 }); G.add(stairBeam.mesh);
  const bounce = new THREE.PointLight(new THREE.Color(.60, .80, 1.0), 1.8, 0, 1.8); bounce.position.set((c1.x + c2.x) / 2, .45, .75); G.add(bounce);   // bounce of the cool light from the pool under the shaft onto the door and the guard

  // ── diffuse light in the tunnel (own environment instead of a sky): cool above, warm bounce from the paving below, weak glints from the shaft and the lanterns ─
  const envFor = (top, mid, bot, kShaft, kWarm) => { const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      uniforms: { top: { value: new THREE.Color(...top) }, mid: { value: new THREE.Color(...mid) }, bot: { value: new THREE.Color(...bot) }, ks: { value: kShaft }, kw: { value: kWarm }, sd: { value: dir } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 top, mid, bot, sd; uniform float ks, kw;
        void main(){ vec3 d = normalize(vD); vec3 c = d.y > 0. ? mix(mid, top, smoothstep(0., .85, d.y)) : mix(mid, bot, smoothstep(0., -.8, d.y));
          c += vec3(.55, .78, 1.0) * ks * smoothstep(.80, .98, dot(d, sd)); c += vec3(1.0, .56, .24) * kw * (smoothstep(.72, .97, dot(d, normalize(vec3(-1., .25, .35)))) + smoothstep(.72, .97, dot(d, normalize(vec3(1., .25, .6)))));
          gl_FragColor = vec4(c, 1.); }` })));
    return ctx.pmrem.fromScene(es, 0, .1, 100).texture; };
  ctx.envs.fort_tunnel = envFor([.10, .18, .28], [.12, .16, .21], [.16, .155, .14], 2.4, 1.4);
  ctx.envs.fort_tunnel_night = envFor([.05, .10, .24], [.07, .11, .20], [.09, .10, .13], 1.2, 1.0);
  ctx.envs.fort_tunnel_crowd = envFor([.12, .19, .27], [.15, .175, .20], [.20, .18, .15], 2.2, 2.0);

  ctx.defaultDome.visible = false;
  const shadowAt = () => ctx.setShadowCenter(OR[0], OR[2] + 10);
  let lampK = 1, isNight = 0;
  const applyState = (name, St) => { if (!name.startsWith('fort_tunnel')) return; shadowAt(); ctx.defaultDome.visible = false; lampK = St.lamps; isNight = St.night;
    beamU.k.value = isNight ? .22 : (name === 'fort_tunnel_crowd' ? .18 : .22); bounce.intensity = isNight ? .8 : 2.6; bounce.color.setRGB(...(isNight ? [.45, .58, 1.0] : [.60, .80, 1.0])); beamU.col.value.setRGB(...(isNight ? [.50, .62, 1.0] : [.62, .82, 1.0])); moteMat.opacity = isNight ? .5 : .85;
    G.userData.shaft.cap.material.color.setRGB(...(isNight ? [1.5, 1.9, 3.4] : [5.5, 6.6, 8.0])); G.userData.shaft.tube.material.color.setScalar(isNight ? .36 : 1);
    outside.material.uniforms.gain.value = isNight ? .10 : 1.5; stairBeam.set(isNight ? .08 : .30, isNight ? [.5, .62, 1.0] : [1, .90, .72]); daySun.intensity = isNight ? 2.5 : DSI; daySun.color.setRGB(...(isNight ? [.5, .62, 1.0] : [1, .92, .78])); dayFill.intensity = isNight ? .4 : 2.2; dayFill.color.setRGB(...(isNight ? [.5, .62, 1.0] : [1, .93, .82])); };
  ctx.onState.push(applyState);

  // ── dressing of the guard-at-the-door scenes (without people): the old key in a keyhole, a hand lantern on the floor or in a hand ─
  const key = Key.key(ctx); key.group.visible = false; G.add(key.group);
  const hand = handLantern(ctx, { I: 1.6 }); hand.group.visible = false; hand.set(0); G.add(hand.group);
  const W = (x, y, z) => new V3(x, y, z).add(G.position);
  const api = {
    group: G, origin: OR, door, lamps, dayDir: DAY, brazier: bz, stool, blanket, cup, kettle, letter, key, handLantern: hand, stone, floor, shadowAt,
    marks: Object.fromEntries(Object.entries(MARKS).map(([k, v]) => [k, { ...v, pos: W(...v.pos) }])),
    cams: Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, camAt(OR, v)])),
    at: (x = 0, y = 0, z = 0) => W(x, y, z),
    // view from the rock side: the rock and the north end of the shell disappear, a cave funnel shows around the opening
    setRockSide(on) { door.rock.visible = !on; door.cave.visible = on; letter.group.visible = !on; const sn = G.getObjectByName('shellNorth'); if (sn) sn.visible = !on; },
    set({ open = 0, bolts = null, rockSide = false, key: kh = null, lantern = null } = {}) {
      door.setOpen(open); (bolts || [open > 0 ? 0 : 1, open > 0 ? 0 : 1, open > 0 ? 0 : 1]).forEach((k, n) => door.setBolt(n, k)); api.setRockSide(rockSide);
      key.group.visible = kh != null; if (kh != null) { const q = G.worldToLocal(door.keyhole(kh)); key.group.position.set(q.x, q.y, q.z + .05); key.group.rotation.set(0, PI / 2, 0); }
      hand.group.visible = !!lantern; if (lantern) { hand.group.position.set(...lantern.pos); hand.group.rotation.set(...(lantern.rot || [0, 0, 0])); hand.set(lantern.k ?? 1); } else hand.set(0);
    },
    update(t) {
      lamps.forEach((l, i) => l.set(lampK, 1 + .035 * Math.sin(t * 6.3 + i * 1.7) + .025 * Math.sin(t * 11.1 + i * 2.9)));
      bz.set(.9 + .08 * Math.sin(t * 5.1) + .05 * Math.sin(t * 12.7));
      const p = mg.attributes.position;
      for (let i = 0; i < NM; i++) { const m = motes[i], s = (m[2] + t * .012 * m[3]) % 1, u = .08 + .84 * ((m[0] + .03 * Math.sin(t * .4 + m[4])) % 1), w = .08 + .84 * ((m[1] + .03 * Math.cos(t * .33 + m[4])) % 1);
        p.setXYZ(i, c1.x + e1.x * u + e2.x * w + down.x * s, c1.y + e1.y * u + e2.y * w + down.y * s, c1.z + e1.z * u + e2.z * w + down.z * s); }
      p.needsUpdate = true;
    },
  };
  if (ctx.state().startsWith('fort_tunnel')) applyState(ctx.state().replace(/_in$/, ''), L.STATES[ctx.state().replace(/_in$/, '')]);
  return api;
}

// local cameras [[pos], [target], fov]: wide on the door, reverse (from the door to the stairs), niche detail, door open onto the rock, medium on the door, side (three-quarter), from the rock side, stairs
export const CAMS = {
  wide: [[0, 1.62, 6.9], [0, 1.95, 0], 60], reverse: [[0, 1.6, 1.3], [0, 2.1, 18], 50], niche: [[-.9, 1.5, 4.3], [1.9, 1.15, 1.9], 46], open: [[.2, 1.6, 6.4], [0, 1.6, 0], 46],
  medium: [[.35, 1.55, 5.2], [.25, 1.62, 0], 46], side: [[-1.35, 1.5, 4.6], [.75, 1.45, .2], 46], rockSide: [[.28, 1.5, -4.1], [.1, 1.62, 3], 46], stairs: [[0, 1.35, 16.6], [0, 2.9, 22.5], 50],
};
// puppet card light per state (ctx.key = { pos | dir, ...PUPPET_KEY[state] }): colour on the lit side (key) and in shadow (amb)
export const PUPPET_KEY = { fort_tunnel: { key: [.97, .94, .89], amb: [.76, .77, .88] }, fort_tunnel_night: { key: [.82, .87, .98], amb: [.56, .61, .83] }, fort_tunnel_crowd: { key: [.98, .93, .85], amb: [.73, .74, .86] } };

// demo: the 4 sheet views (wide, niche, reverse, open with rock) or with &all=1 the 9 views of the original order; &view=<name> pins one camera
export async function demo(ctx) {
  const tun = await build(ctx), Q = ctx.Q;
  const ALL = [['wide', 'fort_tunnel'], ['medium', 'fort_tunnel'], ['side', 'fort_tunnel'], ['reverse', 'fort_tunnel'], ['medium', 'fort_tunnel_night'],
    ['open', 'fort_tunnel_crowd', { open: 1 }], ['rockSide', 'fort_tunnel_crowd', { open: 1, rockSide: true }], ['stairs', 'fort_tunnel'], ['niche', 'fort_tunnel']];
  const SHEET = [['wide', 'fort_tunnel', { bolts: [1, 1, 0], key: 2 }], ['niche', 'fort_tunnel'], ['reverse', 'fort_tunnel'], ['open', 'fort_tunnel_crowd', { open: 1, lantern: { pos: [.92, .074, 1.18], rot: [0, .7, PI / 2], k: 1 } }]];
  const views = Q.get('all') === '1' ? ALL : SHEET, pin = Q.get('view');
  return { dur: views.length, update(t) { const i = Math.min(views.length - 1, Math.floor(t + 1e-6)), v = views[i], cam = tun.cams[pin && tun.cams[pin] ? pin : v[0]];
    ctx.setState(v[1]); tun.set(v[2] || {}); tun.update(t); ctx.setCam(cam.slice(0, 3), cam.slice(3, 6), cam[6]); } };
}
