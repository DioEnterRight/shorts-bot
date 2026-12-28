// props/czech_hedgehog.js (Cons & Coins, on the Segment Zero engine): the Czechoslovak 'rozsochac', the steel anti-tank obstacle of the border fortifications of the
// late 1930s (the 'Czech hedgehog'): three equal angle irons crossed at right angles in their middles, joined by gusset plates, a thick square foot welded on every
// end and a notch there to catch barbed wire. It stands on three feet. Replaces blend/czech_hedgehog (reel_border_road).
// Facts (two sources, read 2026-12-23: en.wikipedia.org/wiki/Czech_hedgehog and cs.wikipedia.org/wiki/Rozsochac): three angles 140 x 140 x 13 mm, each 1.8 m long
// (a later one 2.1 m), about 198 kg; gusset plates with rivets and bolts, or welded; two arms joined at the works, the third bolted on where it was set up with M20
// bolts; square thick-walled feet welded to all ends, with 40 mm holes for setting in concrete; a notch at each end for barbed wire; credited to Major Frantisek Kasik.
// [A] = assumed, no source gives it: the size of the feet and gussets, where and how many the rivets and bolts are, the notch's shape, the colour and the rust.
// Nothing on it moves: it is one bolted and riveted piece.
// Units: metres, Y up. Origin = on the ground under the middle. It rests on three feet.
//   const H = build(ctx, { yaw = 0, finish = 'weathered' | 'paint' | 'rust', arm = 1.8 }) → { group, dims, anchors, set, grips, opens, sections, fixed, drawn, walk }
// demo(ctx): ?m=props/czech_hedgehog — world/showcase.js sheet, then the joint close up and a foot.
// Library tags, size, poly count and proof: sz/ours/models/proof/czech_hedgehog/.
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

const LEG = .14, T = .013, FOOT = .2, FOOT_T = .012, HOLE = .02, GT = .008;
const FINISH = { weathered: ['#45484b', '#57382a', .4], paint: ['#4a5148', '#5a4a38', .15], rust: ['#6e3e24', '#3d2a22', .5] };

const steel = finish => M.memo('hedgehog_' + finish, () => {
  const [a, b, amount] = FINISH[finish], A = M.rgb(a), B = M.rgb(b);
  const t = M.bake(512, (u, v) => { const n = M.pn(u, v, 5, 5) * .45 + M.pn(u, v, 17, 3) * .55, f = M.pn(u, v, 56, 9), k = M.sst(.62 - amount * .42, .8 - amount * .3, n + (f - .5) * .8), pit = M.sst(.62, .8, M.pn(u, v, 90, 13)), c = M.mul(M.mixc(A, B, k), (.8 + f * .4) * (1 - pit * k * .35)); return [...c, .5 + f * .16 - k * .05 - pit * .12, .46 + k * .42]; }, { strength: 1.3, rough: true });
  for (const m of [t.map, t.normalMap, t.roughnessMap]) if (m) m.repeat.set(1.6, 1.6);
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalness: .55, roughness: 1, envMapIntensity: 1 });
});

export function build(ctx, { yaw = 0, finish = 'weathered', arm = 1.8, parent } = {}) {
  const group = new THREE.Group(); group.name = 'czech hedgehog'; if (parent) parent.add(group);
  const body = new THREE.Group(); group.add(body);
  const mat = steel(FINISH[finish] ? finish : 'weathered'), half = arm / 2;
  const add = (geo, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; body.add(m); return m; };
  const AX = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  // a shape drawn in (u, v), pushed t thick along w, set into the model's frame: origin + u U + v Vv + w W
  const plate = (sh, t, U, Vv, W, o) => { const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelOffset: -.0012, bevelSegments: 1, curveSegments: 10 });
    const m = new THREE.Matrix4().makeBasis(U, Vv, W).setPosition(o); g.applyMatrix4(m);
    if (m.determinant() < 0) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i += 3) for (const at of [p, uv]) for (let c = 0; c < at.itemSize; c++) { const a = at.getComponent(i + 1, c); at.setComponent(i + 1, c, at.getComponent(i + 2, c)); at.setComponent(i + 2, c, a); } g.computeVertexNormals(); }
    return g; };
  const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };

  // ── the three angle irons. Arm a runs along axis a; its two flanges stand towards the other two axes. A notch near each end of each flange's free edge ──
  const heel = a => a * .0016;   // each arm a hair off the last, so that no two faces lie in one plane where they cross
  const section = (leg, r1 = .015, r2 = .0075) => { const sh = new THREE.Shape(); sh.moveTo(.0025, 0); sh.lineTo(leg, 0); sh.lineTo(leg, T - r2); sh.quadraticCurveTo(leg, T, leg - r2, T); sh.lineTo(T + r1, T);
    sh.quadraticCurveTo(T, T, T, T + r1); sh.lineTo(T, leg - r2); sh.quadraticCurveTo(T, leg, T - r2, leg); sh.lineTo(0, leg); sh.lineTo(0, .0025); sh.quadraticCurveTo(0, 0, .0025, 0); return sh; };
  const N0 = .075, NW = .022, ND = .034, cuts = [-half, -half + N0, -half + N0 + NW, half - N0 - NW, half - N0, half];
  for (let a = 0; a < 3; a++) {
    const U = AX[a], B = AX[(a + 1) % 3], C = AX[(a + 2) % 3], o = B.clone().multiplyScalar(heel(a)).addScaledVector(C, heel(a)), frame = new THREE.Matrix4().makeBasis(B, C, U).setPosition(o);
    add(G.merge(cuts.slice(1).map((to, i) => new THREE.ExtrudeGeometry(section(i % 2 ? LEG - ND : LEG), { depth: to - cuts[i], bevelEnabled: false, curveSegments: 4 }).translate(0, 0, cuts[i]).applyMatrix4(frame))), `angle arm ${a + 1}`);
    // ── the feet: a square plate welded across each end, with its hole ──
    for (const e of [-1, 1]) {
      const c = LEG * .32, sq = poly([[c - FOOT / 2, c - FOOT / 2], [c + FOOT / 2, c - FOOT / 2], [c + FOOT / 2, c + FOOT / 2], [c - FOOT / 2, c + FOOT / 2]]), h = new THREE.Path(); h.absarc(c + .045, c + .045, HOLE, 0, PI * 2, true); sq.holes.push(h);
      add(plate(sq, FOOT_T, B, C, U, o.clone().addScaledVector(U, e * half - (e < 0 ? FOOT_T : 0))), 'foot plates');
      // the weld round the joint: a bead along the two outer faces and the two inner ones
      const beads = [[[0, 0], [LEG, 0]], [[0, 0], [0, LEG]], [[T, T], [LEG, T]], [[T, T], [T, LEG]]].map(([p, q]) => { const P = o.clone().addScaledVector(U, e * (half - .003)).addScaledVector(B, p[0]).addScaledVector(C, p[1]), Q = o.clone().addScaledVector(U, e * (half - .003)).addScaledVector(B, q[0]).addScaledVector(C, q[1]), d = Q.clone().sub(P);
        const g = new THREE.CylinderGeometry(.008, .008, d.length(), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate((P.x + Q.x) / 2, (P.y + Q.y) / 2, (P.z + Q.z) / 2); return g; });
      add(G.merge(beads), 'weld beads');
    }
  }
  // ── the joint: a gusset plate on the back of each pair of flanges. Pair 0-1 was riveted at the works; the third arm is bolted on where it stands (M20) ──
  const oct = (hx, hy) => { const c = LEG / 2, r = .25, w = .085; return poly([[c - r, c - w], [c - w, c - w], [c - w, c - r], [c + w, c - r], [c + w, c - w], [c + r, c - w], [c + r, c + w], [c + w, c + w], [c + w, c + r], [c - w, c + r], [c - w, c + w], [c - r, c + w]].map(([x, y]) => [x + hx, y + hy])); };
  const spots = [[LEG / 2 - .2, .045], [LEG / 2 - .2, .1], [LEG / 2 + .2, .045], [LEG / 2 + .2, .1], [.045, LEG / 2 - .2], [.1, LEG / 2 - .2], [.045, LEG / 2 + .2], [.1, LEG / 2 + .2], [.07, .07]];
  const rivets = [], bolts = [];
  for (let a = 0; a < 3; a++) {
    const U = AX[a], B = AX[(a + 1) % 3], N = AX[(a + 2) % 3], o = N.clone().multiplyScalar(-GT - a * .0004);
    add(plate(oct(0, 0), GT, U, B, N, o), 'gusset plates');
    const q = new THREE.Quaternion().setFromUnitVectors(UP, N.clone().negate());
    for (const [u, v] of spots) {
      const at = U.clone().multiplyScalar(u).addScaledVector(B, v).addScaledVector(N, -GT - a * .0004);
      const head = a === 0 ? [new THREE.SphereGeometry(.02, 12, 5, 0, PI * 2, 0, PI / 2).scale(1, .75, 1)]
        : [new THREE.CylinderGeometry(.021, .021, .004, 14).translate(0, .002, 0), new THREE.CylinderGeometry(.0175, .0175, .013, 6).translate(0, .0095, 0), new THREE.CylinderGeometry(.0095, .0095, .012, 8).translate(0, .021, 0)];
      for (const g of head) { g.applyQuaternion(q); g.translate(at.x, at.y, at.z); (a === 0 ? rivets : bolts).push(g); }
    }
  }
  add(G.merge(rivets), 'rivets'); add(G.merge(bolts), 'bolts');

  // stand it on three feet: the corner of the cube the arms draw, (1, 1, 1), points up
  body.quaternion.setFromUnitVectors(V(1, 1, 1).normalize(), UP);
  body.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  group.updateMatrixWorld(true);
  const own = new THREE.Box3(); body.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); const p = m.geometry.attributes.position, mm = new THREE.Matrix4().compose(body.position, body.quaternion, body.scale), v = V(); for (let i = 0; i < p.count; i++) own.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(mm)); } });
  body.position.y = -own.min.y;
  const size = own.getSize(V()), tip = (a, e) => AX[a].clone().multiplyScalar(e * half).applyQuaternion(body.quaternion).add(body.position);

  const api = {
    group, grips: [], opens: [], sections: [],
    dims: { L: size.x, H: size.y, W: size.z, arm, angle: LEG, thick: T },
    anchors: { centre: body.position.clone(), feet: [0, 1, 2].map(a => tip(a, -1)), tips: [0, 1, 2].map(a => tip(a, 1)) },
    fixed: { 'angle arm': 'one bolted and riveted obstacle: nothing on it moves', 'foot plates': 'welded across the ends', 'weld beads': 'welds', 'gusset plates': 'riveted and bolted to the arms', rivets: 'closed hot', bolts: 'drawn tight where it was set up' },
    drawn: {},
    // once round it, a little above, then down to the joint
    walk: { for: .9, legs: [{ name: 'round it', keys: [0, 1, 2, 3, 4, 5, 6].map(i => { const q = .35 + i * PI / 3, r = i < 5 ? 1.75 : 1.35; return [i * 1.4, Math.sin(q) * r, size.y * (i < 5 ? 1.12 : 1), Math.cos(q) * r, 0, size.y * .48, 0, 40]; }) }], at: {} },
    set: () => api,
  };
  return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const H = build(ctx); ctx.scene.add(H.group);
  const c = H.anchors.centre, f = H.anchors.feet[0];
  const views = [{ pos: [c.x + .75, c.y + .45, c.z + .85], look: [c.x, c.y, c.z], fov: 36, state: 'studio' }, { pos: [c.x - .8, c.y + .5, c.z - .7], look: [c.x, c.y, c.z], fov: 34, state: 'studio' }, { pos: [f.x * 1.9 + .25, f.y + .5, f.z * 1.9 + .25], look: [f.x, f.y + .05, f.z], fov: 30, state: 'studio' }];
  const S = await showcase(ctx, H.group, { front: 'z', state: 'studio', strip: [], figure: true, views });
  return { ...S, model: H.group, api: H };
}
