// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/vault_door.js: HEAVY VAULT DOOR of the fort cluster, the hero prop of the tunnel: a massive iron leaf with an arched top (1.7 x 2.6 m), riveted rim, two bands, two hinges on the left,
// THREE identical locks on the right (brass escutcheon with a keyhole, square bolt into a staple on the frame), a pull ring; a stone arch of voussoirs with a keystone carved with a crown, a sill;
// broken rock right behind the door (the door opens onto rock) and a rock funnel for views from the rock side (hidden by default).
// Units: metres, Y up. Group origin = centre of the opening on the floor in the plane of the front wall (z = 0); +Z = into the room; hinges at x = -w / 2; the leaf opens into the room.
// build(ctx, { crest = true }) -> { group, pivot, rock, cave, bolts, parts, setOpen(k 0..1), setBolt(i, k 1 = locked), keyhole(i) -> Vector3 (world), open }. crest = crown on the keystone.
// Light: any state (in the tunnel: fort_tunnel). Demo: ?m=props/vault_door (4 views in the fort tunnel: medium front, lock detail with the key, three-quarter, open onto the rock; ?view=0..3 pins one).
// Example: const d = await build(ctx); group.add(d.group); d.setBolt(2, 0); d.setOpen(.5);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import { DOOR, PAL, P as MARKS } from '../sets/fort_layout.js';
import { Blocks, ring, rockFace, mats as stoneMats, STONE, FLOOR, C, basis } from '../sets/fort_stone.js';

const PI = Math.PI, rad = d => d * PI / 180, D = DOOR, V3 = THREE.Vector3;
const M = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const T = (g, x, y, z) => g.translate(x, y, z);

// outline of the leaf (rectangle + half circle) inset by d; origin = bottom left corner of the leaf
function outline(d = 0) { const s = new THREE.Shape(), w = D.w; s.moveTo(d, d); s.lineTo(w - d, d); s.lineTo(w - d, D.ys); s.absarc(w / 2, D.ys, D.r - d, 0, PI, false); s.lineTo(d, d); return s; }
const ext = (shape, depth, bevel = .008, seg = 2) => new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 32 }).translate(0, 0, bevel);

let _im = null;
export function ironMats() {
  if (_im) return _im;
  const P = PAL, rnd = util.rng(5050);
  // leaf plate: painted variation of dark blue, lighter worn spots, rust in the corners, at the bottom edge and under the bands
  const plate = util.canvasTex(512, 784, (g, w, h) => {
    g.fillStyle = P.iron; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 110, light = rnd() > .5, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, light ? 'rgba(58,74,116,.24)' : 'rgba(14,18,34,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const rust = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(124,84,58,${a})`); gr.addColorStop(.6, `rgba(104,72,54,${a * .45})`); gr.addColorStop(1, 'rgba(100,70,52,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (let i = 0; i < 30; i++) rust(rnd() * w, h - rnd() * 30, 18 + rnd() * 34, .30);
    for (const y of D.band) for (let i = 0; i < 12; i++) rust(rnd() * w, h * (1 - y / D.h) + 26 + rnd() * 8, 8 + rnd() * 12, .20);
    for (const [x, y] of [[0, h], [w, h]]) rust(x, y, 90, .40);
    for (let i = 0; i < 160; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = rnd() > .5 ? 'rgba(110,116,136,.07)' : 'rgba(14,15,20,.10)'; g.fillRect(x, y, 1 + rnd() * 1.5, 4 + rnd() * 14); }
  });
  plate.repeat.set(1 / D.w, 1 / D.h);
  const dent = util.per((x, y) => util.fbm(x, y, 3), 7), fine = util.per((x, y) => util.fbm(x + 4.1, y + 1.3, 3), 30);
  const hammer = util.heightTex(256, (u, v) => dent(u, v) * .8 + fine(u, v) * .2, 3.2); hammer.normalMap.repeat.set(1.5, 1.5);
  const hammer2 = hammer.normalMap.clone(); hammer2.repeat.set(3, 3); hammer2.needsUpdate = true;
  _im = {
    plate: new THREE.MeshStandardMaterial({ map: plate, emissive: '#060c1c', emissiveIntensity: 1, normalMap: hammer.normalMap, normalScale: new THREE.Vector2(1.5, 1.5), roughness: .60, metalness: .30 }),
    iron: new THREE.MeshStandardMaterial({ color: '#222b46', emissive: '#050a18', normalMap: hammer2, normalScale: new THREE.Vector2(.55, .55), roughness: .56, metalness: .35 }),
    ironDark: new THREE.MeshStandardMaterial({ color: P.ironDark, emissive: '#070e1e', normalMap: hammer2, normalScale: new THREE.Vector2(.5, .5), roughness: .58, metalness: .35 }),
    rivet: new THREE.MeshStandardMaterial({ color: '#2b3556', emissive: '#050a18', roughness: .46, metalness: .45 }),
    steel: new THREE.MeshStandardMaterial({ color: '#7e8490', normalMap: hammer2, normalScale: new THREE.Vector2(.4, .4), roughness: .5, metalness: .55 }),
    brass: new THREE.MeshStandardMaterial({ color: P.brass, roughness: .42, metalness: .8 }),
    hole: new THREE.MeshBasicMaterial({ color: '#0c0b10' }),
  };
  return _im;
}

// crown carved into the keystone (dark groove + light edge below it)
function crownTex() {
  return util.canvasTex(256, 200, (g, w, h) => {
    const path = () => { g.beginPath(); g.moveTo(52, 150); g.lineTo(38, 78); g.lineTo(86, 112); g.lineTo(128, 52); g.lineTo(170, 112); g.lineTo(218, 78); g.lineTo(204, 150); g.closePath();
      g.moveTo(54, 168); g.lineTo(202, 168); for (const [x, y] of [[38, 70], [128, 44], [218, 70]]) { g.moveTo(x + 9, y); g.arc(x, y, 9, 0, PI * 2); } };
    g.lineJoin = g.lineCap = 'round';
    g.translate(0, 4); g.strokeStyle = 'rgba(255,246,214,.55)'; g.lineWidth = 9; path(); g.stroke();
    g.translate(0, -4); g.strokeStyle = 'rgba(112,88,52,.80)'; g.lineWidth = 9; path(); g.stroke();
    g.strokeStyle = 'rgba(70,54,30,.55)'; g.lineWidth = 4; path(); g.stroke();
  });
}

export async function build(ctx, o = {}) {
  const G = new THREE.Group(), im = ironMats(), sm = stoneMats(), w = D.w, t = D.t; G.name = 'door';
  const parts = {};

  // ── stone frame: sill, jambs of blocks (alternately wider and narrower), arch of 7 voussoirs with a keystone ─
  const B = new Blocks(551, { r: .02 }), cy = D.sill + D.ys, zc = D.zFront - D.depth / 2, I = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  B.box(I(0, D.sill / 2, (D.zFront - D.depth + .46) / 2), w + 2 * D.frame + .22, D.sill, D.depth + .46 - D.zFront, C(PAL.floorPath), .028);
  const nj = 4, hj = D.ys / nj;
  for (const s of [-1, 1]) for (let i = 0; i < nj; i++) { const wj = D.frame + (i % 2 ? .10 : 0); B.box(I(s * (w / 2 + wj / 2), D.sill + (i + .5) * hj, zc), wj - .004, hj - .016, D.depth, STONE[(i * 2 + (s > 0 ? 1 : 0)) % STONE.length]); }
  const faces = ring(B, { cy, rIn: D.r, rOut: D.r + D.frame, n: 7, z: D.zFront - D.depth, depth: D.depth, bevel: .02, key: { i: 3, extra: .15, proud: .035 } });
  const stone = B.mesh(sm.block, 'doorFrame'); G.add(stone); parts.stone = stone;
  const crown = M(new THREE.PlaneGeometry(.40, .31), ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: crownTex(), roughness: .95, polygonOffset: true, polygonOffsetFactor: -2 })), false);
  crown.position.set(0, cy + D.r + D.frame / 2 + .075, D.zFront + .036); crown.visible = o.crest !== false; G.add(crown); parts.crown = crown;

  // ── rock behind the door (flatter under the letter, so the letter does not cut into it) ─
  const rock = rockFace({ w: w + .5, h: D.h + .5, amp: .16, maxZ: (x, y) => (Math.abs(x - MARKS.letter.pos[0]) < .36 && y > MARKS.letter.pos[1] - 1.5 - .66 - .1 && y < MARKS.letter.pos[1] - 1.5 + .22 ? .085 : null) }); rock.position.set(0, D.sill + D.h / 2 + .1, D.zRock); G.add(rock);

  // ── view from the rock side: a funnel of broken rock around the opening, widening toward the camera; hidden by default ─
  const cave = (() => { const yc = 1.35, rO = th => { const c = Math.cos(th), s = Math.sin(th), t1 = (w / 2) / Math.max(Math.abs(c), 1e-4), y = yc + t1 * s;
      if (y < D.sill) return (yc - D.sill) / Math.abs(s); if (y <= cy) return t1; const k = cy - yc; return (2 * k * s + Math.sqrt(4 * k * k * s * s + 4 * (D.r * D.r - k * k))) / 2; };
    const NA = 34, RR = [0, .10, .20, .30, .42, .58, .80], ZZ = [0, .35, .9, 1.7, 2.7, 3.9, 5.4], rnd = util.rng(4242), P = [];
    for (let j = 0; j < RR.length; j++) for (let i = 0; i < NA; i++) { const th = i / NA * PI * 2, r = rO(th) + .10 + .16 * util.vnoise(i * .7, 3.1) + RR[j] + (j ? .22 * (util.vnoise(i * .9 + j * 3.3, j * 1.7) - .5) : 0), jit = j ? .10 : 0;
      P.push(new V3(Math.cos(th) * r + (rnd() - .5) * jit, yc + Math.sin(th) * r + (rnd() - .5) * jit, D.zFront - D.depth - .05 - ZZ[j] - (j ? rnd() * .2 : 0))); }
    const pos = [], cl = [], a = C(PAL.rock), b = C(PAL.rockDark), tc = new THREE.Color(), n = new V3(), e1 = new V3(), e2 = new V3();
    const tri = (p, q, r) => { n.crossVectors(e1.subVectors(q, p), e2.subVectors(r, p)).normalize(); tc.copy(b).lerp(a, util.sst(-.2, .8, n.y + (rnd() - .5) * .6)); for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z); cl.push(tc.r, tc.g, tc.b); } };
    for (let j = 0; j < RR.length - 1; j++) for (let i = 0; i < NA; i++) { const i2 = (i + 1) % NA, p00 = P[j * NA + i], p10 = P[j * NA + i2], p01 = P[(j + 1) * NA + i], p11 = P[(j + 1) * NA + i2]; tri(p00, p01, p11); tri(p00, p11, p10); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, flatShading: true, side: THREE.DoubleSide })); m.name = 'cave'; m.visible = false; m.castShadow = false; return m; })();
  G.add(cave);

  // ── leaf: hinge axis = left front edge; inside K the leaf has its bottom left corner at (0, 0) and the front face of the plate at z = 0 ─
  const pivot = new THREE.Group(); pivot.position.set(-w / 2, D.sill + .012, D.zLeaf); G.add(pivot);
  const K = new THREE.Group(); pivot.add(K);
  K.add(M(T(ext(outline(.008), t, .012), 0, 0, -t), im.plate));
  const rimS = outline(.008); rimS.holes.push(new THREE.Path(outline(.128).getPoints(40))); K.add(M(ext(rimS, .026, .007), im.iron));
  const rimB = outline(.008); rimB.holes.push(new THREE.Path(outline(.10).getPoints(40))); K.add(M(T(ext(rimB, .014, .004), 0, 0, -t - .014), im.ironDark));

  const fix = [], dark = [], brass = [], holes = [], rivets = [], frameFix = [];   // merged meshes by material; frameFix = parts on the frame (in G coordinates, they do not turn)
  const rbox = (sx, sy, zParam, x, y, z, r = .008) => T(new RoundedBoxGeometry(sx, sy, zParam, 2, Math.min(r, sx * .45, sy * .45, zParam * .45)), x, y, z);
  const rivet = (x, y, z, s = 1) => rivets.push(T(new THREE.SphereGeometry(.027 * s, 10, 5, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, .62), x, y, z));
  // rivets around the rim
  for (const p of outline(.068).getSpacedPoints(44)) rivet(p.x, p.y, .026);
  // bands: top (through the top lock) and bottom (with the ring); rivets every 0.17 m except under the hinge and the lock
  const bandH = .15;
  for (const [bi, y] of D.band.entries()) { fix.push(rbox(w - .25, bandH, .018, w / 2, y, .009, .006));
    for (let x = .22; x < w - .15; x += .17) if (!(bi === 0 && (x < .74 || x > D.lockX - .26)) && !(bi === 1 && Math.abs(x - w / 2) < .1)) rivet(x, y, .018, .9); }
  // hinges: strap with a point + barrel; the frame gets the counterpart (outside the leaf, in G)
  const strap = (len, hh) => { const s = new THREE.Shape(); s.moveTo(0, -hh / 2); s.lineTo(len - hh * .75, -hh / 2); s.lineTo(len, 0); s.lineTo(len - hh * .75, hh / 2); s.lineTo(0, hh / 2); s.closePath(); return ext(s, .034, .008); };
  for (const [hi, y] of D.hinge.entries()) { const len = hi === 0 ? .70 : .60;
    dark.push(T(strap(len, .165), -.02, y, .016)); for (let x = .12; x < len - .16; x += .16) rivet(x, y, .05, 1.05);
    dark.push(T(new THREE.CylinderGeometry(.043, .043, .13, 18), -.035, y, .045)); }
  // three locks: mounting plate, box, brass escutcheon with the keyhole; the bolts are separate (they slide)
  const bolts = [], kh = [];
  for (const [li, y] of D.locks.entries()) { const x = D.lockX;
    dark.push(rbox(.31, .50, .016, x, y, .026, .006)); for (const [dx, dy] of [[-.10, .205], [.10, .205], [-.10, -.205], [.10, -.205]]) rivet(x + dx, y + dy, .034, .95);
    fix.push(rbox(.37, .33, .085, x, y, .034 + .0425, .022));
    brass.push(T(new THREE.CylinderGeometry(.092, .098, .016, 40).rotateX(PI / 2), x, y, .127)); brass.push(T(new THREE.TorusGeometry(.090, .009, 8, 40), x, y, .134));
    const ks = new THREE.Shape(); ks.absarc(0, .018, .026, -PI * .28, PI * 1.28, false); ks.lineTo(-.02, -.05); ks.lineTo(.02, -.05); ks.closePath();
    holes.push(T(new THREE.ShapeGeometry(ks, 16), x, y, .1362)); kh.push(new V3(x, y + .012, .137));
    const bolt = M(rbox(.26, .135, .05, 0, 0, 0, .012), im.steel); bolt.position.set(x + .29, y, .09); bolt.userData = { x1: x + .29, x0: x + .29 - .19 }; K.add(bolt); bolts.push(bolt);
    // staple on the frame (in G coordinates): bars above the bolt, below it and in front
    const kx = w / 2 + .12, ky = D.sill + .012 + y, kz = D.zFront;
    frameFix.push(rbox(.13, .035, .085, kx, ky + .09, kz + .04, .008), rbox(.13, .035, .085, kx, ky - .09, kz + .04, .008), rbox(.13, .215, .022, kx, ky, kz + .086, .008)); }
  // pull ring on the bottom band
  dark.push(T(new THREE.CylinderGeometry(.022, .022, .05, 12).rotateX(PI / 2), w / 2, D.band[1] + .015, .04)); dark.push(T(new THREE.TorusGeometry(.068, .013, 10, 32).rotateX(rad(-14)), w / 2, D.band[1] - .05, .058));
  // back side: three bolt housings and a row of rivets
  for (const y of D.locks) { dark.push(rbox(.30, .26, .03, D.lockX, y, -t - .015, .008)); }
  for (const p of outline(.055).getSpacedPoints(30)) rivets.push(T(new THREE.SphereGeometry(.022, 8, 4, 0, PI * 2, 0, PI / 2).rotateX(-PI / 2).scale(1, 1, .6), p.x, p.y, -t - .014));
  // hinge counterparts on the frame (in G coordinates)
  for (const y of D.hinge) { frameFix.push(rbox(.15, .20, .022, -w / 2 - .10, D.sill + .012 + y, D.zFront + .011, .006)); frameFix.push(T(new THREE.CylinderGeometry(.043, .043, .07, 18), -w / 2 - .035, D.sill + .012 + y - .10, D.zLeaf + .045));
    frameFix.push(T(new THREE.CylinderGeometry(.043, .043, .07, 18), -w / 2 - .035, D.sill + .012 + y + .10, D.zLeaf + .045)); }
  const mg = (list, mat) => { const g = mergeGeometries(list.map(x => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); y.clearGroups(); return y; }), false); return M(g, mat); };
  K.add(mg(fix, im.iron), mg(dark, im.ironDark), mg(brass, im.brass), mg(rivets, im.rivet)); const hm = mg(holes, im.hole); hm.castShadow = false; K.add(hm);
  G.add(mg(frameFix, im.ironDark));

  const api = {
    group: G, pivot, rock, cave, bolts, parts, open: 0,
    setOpen(k) { api.open = k; pivot.rotation.y = -k * rad(100); },
    setBolt(i, k) { const b = bolts[i]; b.position.x = util.lerp(b.userData.x0, b.userData.x1, k); },
    keyhole(i) { G.updateMatrixWorld(true); return K.localToWorld(kh[i].clone()); },
    update() {},
  };
  return api;
}

// demo: the door in its tunnel (sets/fort_tunnel.js, state fort_tunnel): view 0 medium front, 1 lock detail with the old key in the bottom lock, 2 three-quarter, 3 open onto the rock (?view=0..3 pins one)
export async function demo(ctx) {
  const T = await (await import('../sets/fort_tunnel.js')).build(ctx, { extra: true }), W = p => T.at(...p).toArray(), pin = ctx.Q.has('view') ? +ctx.Q.get('view') : -1;
  const views = [{ cam: [[.35, 1.55, 5.2], [.25, 1.62, 0], 46] }, { cam: [[1.25, 1.2, 1.55], [.5, 1.05, .1], 32], set: { bolts: [1, 1, 0], key: 2 } },
    { cam: [[-1.35, 1.5, 4.6], [.75, 1.45, .2], 46] }, { cam: [[.2, 1.6, 6.4], [0, 1.6, 0], 46], st: 'fort_tunnel_crowd', set: { open: 1 } }];
  return { dur: views.length, update(t) { const v = views[pin >= 0 ? pin : Math.min(views.length - 1, Math.floor(t + 1e-6))]; ctx.setState(v.st || 'fort_tunnel'); T.set(v.set || {}); T.update(t);
    ctx.setCam(W(v.cam[0]), W(v.cam[1]), v.cam[2]); } };
}
