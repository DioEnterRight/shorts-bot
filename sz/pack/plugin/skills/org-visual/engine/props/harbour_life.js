// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/harbour_life.js: small life for harbour and coast shots seen from above or across the water: a steam harbour tug and a flock of gulls (fills empty water in wide shots).
// Units: metres. Tug local frame: bow +X, starboard +Z, Y up, waterline y = 0 (draught 1.5 m), origin amidships. Gull: beak +X, wings along ±Z.
// tug(ctx) → { group, anchors: { funnel }, DIMS: { len, beam } }   18 x 5.6 m steam tug: dark hull with a red boot stripe and a cream rubbing strake, wooden deck, tyre fenders,
//   towing arch and bitts, cream deckhouse with portholes, wheelhouse with a band of windows, ochre funnel with a black top (anchors.funnel = top of the funnel, for steam from kit/steam.js), mast.
//   group is NOT added to the scene; the tug has no moving parts (move the group; sets/sea.js hull() / trail() give it a bow wave and a wake).
// gulls(ctx, n = 7) → { group, birds, set(t, at) }   n gulls (span about 2.9 m); set(t, at) places them every frame: at(i, t) → { pos: Vector3, dir: Vector3 (flight direction), bank? (rad) } or null
//   (hidden); the wing beat (flapping alternating with gliding) is a pure function of t, each bird with its own phase and rate.
// circling({ center = [0, 0, 0], radius = 12, height = 10, speed = .35, spread = 4 }) → at(i, t): a ready flight path, the flock circling a point with banked turns and a slow bob.
// build(ctx, { gulls = 7, flight }) → { group, tug, gulls, set(t) }: the tug with the flock circling above it (flight = an at() function, default circling over the funnel).
// Materials: kit/mat.js paint (clearcoat) and matte; no names, no lettering, no flags.
// demo(ctx): t = 0-3 sheet of the tug on calm harbour water (sets/sea.js, sea_day) with the gulls circling above, 4-6 light strip (sea_grey, sea_storm, sea_dawn),
//   7 under way at 4 m/s with bow wave and wake, low view from the water, gulls overhead (sea_day).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

export function tug(ctx) {
  const group = new THREE.Group(); group.name = 'tug';
  const LEN = 18, HB = 2.8, DR = 1.5, add = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; group.add(o); return o; };
  // hull lofted from sections: rounded stern, sharp bow, the deck rises toward the bow
  const N = 15, st = [], hb = k => HB * (k < 0 ? 1 - Math.pow(-k, 4.5) * .55 : 1 - Math.pow(k, 2.1)), deckY = k => 1.15 + .95 * Math.pow(Math.max(0, k), 2) + .2 * Math.pow(Math.max(0, -k), 2);
  for (let i = 0; i < N; i++) { const k = i / (N - 1) * 2 - 1, x = k * LEN / 2, b = Math.max(.02, hb(k)), h = deckY(k), d = DR * (1 - .5 * Math.pow(Math.abs(k), 3));
    st.push({ x, b, h, ring: [[0, -d], [b * .7, -d * .95], [b * .98, -.25], [b * 1.02, h], [b * .99, h + .42]] }); }
  { const pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < 4; j++) for (const s of [1, -1]) { const A = st[i], B = st[i + 1], p = (S, q) => [S.x, S.ring[q][1], S.ring[q][0] * s];
      s > 0 ? quad(p(A, j), p(B, j), p(B, j + 1), p(A, j + 1)) : quad(p(A, j), p(A, j + 1), p(B, j + 1), p(B, j)); }   // outward winding on both sides
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const hm = M.paint('#1f2529', { rough: .55, coat: .2 }).clone(); hm.side = THREE.DoubleSide; add(g, hm);   // double-sided: the inner face of the bulwark shows above the deck
    const dk = []; for (let i = 0; i < N - 1; i++) { const A = st[i], B = st[i + 1]; dk.push(A.x, A.h, A.b, B.x, B.h, B.b, B.x, B.h, -B.b, A.x, A.h, A.b, B.x, B.h, -B.b, A.x, A.h, -A.b); }
    const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(dk, 3)); d.computeVertexNormals(); add(d, M.matte('#8a6a48', .8));
    for (const s of [1, -1]) { add(G.tube(st.map(S => [S.x, S.h + .43, S.b * 1.0 * s]), .07, 6), M.matte('#e8dcc0', .6), false); add(G.tube(st.map(S => [S.x, S.h * .55, S.b * 1.03 * s]), .09, 6), M.matte('#7a2e24', .7), false); } }
  // old tyres as fenders, stern bitts, towing arch
  { const ty = []; for (const s of [1, -1]) for (const k of [-.55, -.25, .05, .35]) { const t = new THREE.TorusGeometry(.36, .13, 8, 16); t.rotateY(PI / 2); t.rotateZ(.0); t.translate(k * LEN / 2, deckY(k) - .55, (hb(k) * 1.04 + .12) * s); ty.push(t); }
    add(G.merge(ty), M.matte('#17181a', .9));
    const bw = []; for (const s of [1, -1]) bw.push(new THREE.CylinderGeometry(.11, .13, .5, 8).translate(-6.3, deckY(-.7) + .25, .9 * s)); bw.push(G.tube([[-4.6, deckY(-.5), -2.2], [-4.6, deckY(-.5) + 1.25, -1.6], [-4.6, deckY(-.5) + 1.4, 0], [-4.6, deckY(-.5) + 1.25, 1.6], [-4.6, deckY(-.5), 2.2]], .07, 6));
    add(G.merge(bw), M.iron(.5)); }
  // superstructure: deckhouse with portholes, wheelhouse with a band of windows and a brown roof, tall funnel with a black top, mast
  const y0 = deckY(0), cream = M.paint('#e9dfc6', { rough: .5, coat: .15 }), glass = M.paint('#16222c', { rough: .12, coat: 1 }), roof = M.matte('#7a3b2a', .7);
  add(G.rbox(6.6, 1.9, 3.3, .1), cream).position.set(-.3, y0 + .95, 0);
  { const ph = []; for (const s of [1, -1]) for (const x of [-2.6, -1.3, 0, 1.3]) ph.push(new THREE.CylinderGeometry(.2, .2, .06, 14).rotateX(PI / 2).translate(x - .3, y0 + 1.15, 1.66 * s)); add(G.merge(ph), glass, false); }
  add(G.rbox(6.9, .12, 3.6, .04), roof).position.set(-.3, y0 + 1.95, 0);
  add(G.rbox(2.6, 2.0, 2.7, .08), cream).position.set(2.3, y0 + 3.0, 0); add(G.rbox(2.66, .72, 2.76, .04), glass).position.set(2.3, y0 + 3.35, 0);
  { const pl = []; for (const [x, z] of [[1.02, 1.36], [1.02, -1.36], [3.58, 1.36], [3.58, -1.36], [3.61, .45], [3.61, -.45], [2.3, 1.39], [2.3, -1.39]]) pl.push(new THREE.BoxGeometry(.1, .76, .1).translate(x, y0 + 3.35, z)); add(G.merge(pl), cream, false); }
  add(G.rbox(3.0, .14, 3.1, .05), roof).position.set(2.3, y0 + 4.05, 0);
  const fx = -1.5, fTop = y0 + 1.95 + 4.3;
  add(new THREE.CylinderGeometry(.6, .66, 3.4, 20).translate(fx, y0 + 1.95 + 1.7, 0), M.paint('#c8a257', { rough: .5, coat: .15 }));
  add(new THREE.CylinderGeometry(.62, .62, .9, 20).translate(fx, y0 + 1.95 + 3.85, 0), M.matte('#15161a', .7));
  { const ms = [new THREE.CylinderGeometry(.05, .07, 4.6, 8).translate(4.4, y0 + 2.3, 0), new THREE.CylinderGeometry(.03, .03, 1.8, 6).rotateX(PI / 2).translate(4.4, y0 + 3.9, 0), new THREE.CylinderGeometry(.045, .06, 3.2, 8).translate(-3.4, y0 + 1.95 + 1.6, 0)]; add(G.merge(ms), M.matte('#5a4632', .7)); }
  for (const s of [1, -1]) add(new THREE.TorusGeometry(.3, .075, 8, 18), M.matte('#d9562b', .6), false).position.set(2.05, y0 + 1.2, 1.7 * s);   // lifebuoys on the sides of the deckhouse
  return { group, anchors: { funnel: V(fx, fTop, 0) }, DIMS: { len: LEN, beam: HB * 2 } };
}

export function gulls(ctx, n = 7) {
  const group = new THREE.Group(); group.name = 'gulls';
  const white = new THREE.MeshStandardMaterial({ color: '#f3f2ec', roughness: .8, envMapIntensity: .8 }), grey = new THREE.MeshStandardMaterial({ color: '#aab3bb', roughness: .8, side: THREE.DoubleSide, envMapIntensity: .8 }),
    black = new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: .8, side: THREE.DoubleSide }), beak = new THREE.MeshStandardMaterial({ color: '#e0a02a', roughness: .6 });
  const body = G.merge([new THREE.SphereGeometry(.1, 12, 8).scale(2.3, .95, .95), new THREE.SphereGeometry(.068, 10, 8).translate(.22, .035, 0), new THREE.ConeGeometry(.03, .16, 6).rotateZ(-PI / 2).translate(-.3, .01, 0).scale(1, .35, 1.6)]);
  const beakG = new THREE.ConeGeometry(.02, .09, 6).rotateZ(-PI / 2).translate(.32, .03, 0);
  // wing in two panels (flapping axis = X, the wing extends along +Z): the inner panel is wider, the outer one tapers into a black tip
  const panel = (c0, c1, len) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.5 * c0, 0, 0, -.5 * c0, 0, 0, -.45 * c1, 0, len, .5 * c0, 0, 0, -.45 * c1, 0, len, .35 * c1, 0, len], 3)); g.computeVertexNormals(); return g; };
  const inner = panel(.19, .16, .36), outer = panel(.16, .07, .26), tip = panel(.07, .01, .16).translate(-.03, 0, .26);
  const birds = [];
  for (let i = 0; i < n; i++) { const b = new THREE.Group(), o = new THREE.Mesh(body, white), k = new THREE.Mesh(beakG, beak), W = []; o.castShadow = false; b.add(o, k);
    for (const s of [1, -1]) { const p1 = new THREE.Group(), p2 = new THREE.Group(); p1.position.set(.02, .04, .06 * s); p1.scale.z = s; p2.position.set(0, 0, .36); p1.add(new THREE.Mesh(inner, grey), p2); p2.add(new THREE.Mesh(outer, grey), new THREE.Mesh(tip, black)); b.add(p1); W.push([p1, p2, s]); }
    b.scale.setScalar(1.75); group.add(b); birds.push({ b, W, ph: i * 2.399, f: 2.6 + (i * .37 % 1) * .7 }); }
  const UPV = V(0, 1, 0), m4 = new THREE.Matrix4(), xa = V(), ya = V(), za = V();
  return { group, birds, set(t, at) {
    birds.forEach((B, i) => { const a = at(i, t); B.b.visible = !!a; if (!a) return;
      xa.copy(a.dir).normalize(); za.crossVectors(xa, UPV).normalize(); ya.crossVectors(za, xa); m4.makeBasis(xa, ya, za); B.b.quaternion.setFromRotationMatrix(m4); B.b.position.copy(a.pos); B.b.rotateX(a.bank || 0);
      const glide = .5 + .5 * Math.sin(t * .9 + B.ph * 1.7), amp = .12 + .5 * (1 - glide * glide * .8), w = Math.sin(t * B.f * 2 * PI + B.ph);   // flapping alternates with gliding
      for (const [p1, p2, s] of B.W) { p1.rotation.x = -s * (.1 + amp * w); p2.rotation.x = -s * amp * .8 * Math.sin(t * B.f * 2 * PI + B.ph - 1.0); } }); } };
}

// a flock circling a point: each bird on its own radius, height and phase; banked into the turn, slow vertical bob
export const circling = ({ center = [0, 0, 0], radius = 12, height = 10, speed = .35, spread = 4 } = {}) => (i, t) => {
  const r = radius + spread * (((i * .618) % 1) - .5), w = speed * radius / r, a = t * w + i * 2.399, y = center[1] + height + spread * .5 * Math.sin(i * 1.7) + .6 * Math.sin(t * .8 + i);
  return { pos: V(center[0] + Math.cos(a) * r, y, center[2] + Math.sin(a) * r), dir: V(-Math.sin(a), .04 * Math.cos(t * .8 + i), Math.cos(a)), bank: -.32 };
};

export async function build(ctx, { gulls: n = 7, flight = null } = {}) {
  const group = new THREE.Group(); group.name = 'harbourLife';
  const T = tug(ctx), F = gulls(ctx, n), at = flight || circling({ center: [T.anchors.funnel.x, 0, 0], radius: 11, height: 9 });
  group.add(T.group, F.group);
  return { group, tug: T, gulls: F, set(t) { F.set(t, at); } };
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), SEA = await import('../sets/sea.js');
  const life = await build(ctx), W = await SEA.world(ctx, 'sea_day', { sky: false, center: [0, 0], half: 30, sunDist: 110, near: .1 }), sea = W.sea;
  ctx.scene.add(life.group); life.set(0); life.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(life.tug.group); box.min.y = 0;                                       // frame the tug above the water
  const views = [{ pos: [30, 1.6, 9], look: [0, 4.5, 0], fov: 46, state: 'sea_day', set: () => { sea.hull({ id: 'tug', pos: [0, 0, 0], yaw: 0, len: 18, beam: 5.6, speed: 4 });
    sea.trail({ id: 'wake', pts: SEA.linePts({ x: 0, z: 0, yaw: 0, v: 4, stern: 9, ageMax: 60, step: .5 }), width: 6, spread: .3, fade: 40 }); } }];
  const sc = await showcase(ctx, life.group, { state: 'sea_day', front: 'x', ground: false, figure: false, box, lift: 2, strip: ['sea_grey', 'sea_storm', 'sea_dawn'], views,
    onView: (i, v) => { sea.clear(); sea.set({ state: v.state }); } });
  return { ...sc, update(t) { sc.update(t); life.set(t); } };
}
