// props/macro_hand.js (Cons & Coins, on the Segment Zero engine): a whole hand with fingers that bend, for pictures so close that the rig's small drawn hand is not enough: the old finger on the armrest, the carrom flick, the powdered palm.
// Same size as the hand of cast/figure.js (.13 m), same flat skin colour and ink line, so a cut from the figure to the close-up holds. No rings, no marks.
// Frame: metres, Y up, origin = under the middle of the palm (on the wood), the fingers along +X, the palm down. side 'R': the thumb toward -Z; 'L': toward +Z.
//   build(ctx, { side: 'R', skin: '#b97f54', cuff: '#ffffff', sleeve: '#dbe7f6', old: true }) → { group, POSES, set({ pose, to, u, lift, bend, powder }), tip(i) → world position of fingertip i (0 forefinger … 3 little finger, 4 thumb), grips, opens }
//     pose / to / u: from one pose to another: rest (lies on wood) · cock (thumb holds the forefinger back) · flick (shot out, straight) · crooked (badly done) · open (flat, spread) · up (lifted, spread, palm forward: turn the group)
//     lift: raises the forefinger alone (radians; a tremble = .12 * sin) · bend: curls it alone · powder 0..1: white powder on palm and fingertips
// demo(ctx): ?m=props/macro_hand (stills 0 … 5: the poses)
import * as M from '../kit/mat.js';
const { THREE } = M, OUT = '#1d1722', V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u;
// per finger: [sideways, first joint, second, third] in radians, bend down positive; thumb: [sideways, down, roll, second joint, third]
export const POSES = {
  rest: { f: [[.1, .02, .3, .2], [.02, 0, .34, .22], [-.07, .02, .36, .22], [-.17, .05, .38, .24]], t: [.75, .03, 0, .2, .15], y: .004 },
  cock: { f: [[.05, .62, 1.72, 1.05], [-.04, .16, .42, .25], [-.2, .2, .42, .25], [-.38, .26, .42, .25]], t: [.36, .08, 0, .1, -.05], y: .012 },
  flick: { f: [[.02, .2, .06, .02], [-.06, .16, .42, .25], [-.22, .2, .42, .25], [-.4, .26, .42, .25]], t: [.58, .08, 0, .12, .05], y: .012 },
  crooked: { f: [[.4, .1, 1.05, -.12], [.06, .5, 1.1, .7], [-.05, .7, 1.2, .8], [-.2, .8, 1.2, .8]], t: [1.05, .05, 0, .5, .4], y: .016 },
  open: { f: [[.2, 0, .03, .02], [.05, -.02, .03, .02], [-.1, 0, .03, .02], [-.27, .03, .03, .02]], t: [.92, -.03, 0, .08, .05], y: .0 },
  up: { f: [[.26, -.05, .06, .05], [.07, -.08, .06, .05], [-.12, -.05, .06, .05], [-.33, 0, .06, .05]], t: [1.0, 0, 0, .1, .1], y: .0 },
};
const BASE = [[.03, .0245], [.034, .0082], [.0315, -.0085], [.024, -.0245]], LEN = [[.026, .018, .012], [.0285, .02, .0125], [.0265, .0185, .012], [.0205, .0145, .011]], RAD = [.0089, .0093, .0089, .0078], INK = .0021;
export function build(ctx, { side = 'R', skin = '#b97f54', cuff = '#ffffff', sleeve = '#dbe7f6', old = true } = {}) {
  const s = side === 'R' ? -1 : 1, group = new THREE.Group(), hand = new THREE.Group(); group.name = 'close hand'; group.add(hand);
  const flesh = M.matte(skin, .82), ink = new THREE.MeshBasicMaterial({ color: OUT, side: THREE.BackSide }), line = new THREE.MeshBasicMaterial({ color: OUT }), crease = new THREE.MeshBasicMaterial({ color: '#6d3f28' }), pale = M.matte('#e9c6a4', .5), dust = M.matte('#ffffff', 1); dust.transparent = true; const powder = [];
  const add = (to, g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; to.add(o); return o; }, both = (to, fn, m = flesh) => { const o = add(to, fn(0), m); add(to, fn(INK), ink, false); return o; };
  const cap = (len, r) => e => new THREE.CapsuleGeometry(r + e, len, 10, 20).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0);   // from the joint along +X
  // palm: a soft slab, thicker at the thumb's root, and the wrist
  const slab = (rx, ry, rz, x, y, z) => e => { const g = new THREE.SphereGeometry(1, 40, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = V(p.getX(i), p.getY(i), p.getZ(i)), f = k => Math.sign(k) * Math.pow(Math.abs(k), .62); p.setXYZ(i, f(q.x) * (rx + e) + x, f(q.y) * (ry + e) + y, f(q.z) * (rz + e) + z); } g.computeVertexNormals(); return g; };
  const H0 = .0135; both(hand, slab(.036, .0125, .034, -.002, H0, 0)); both(hand, slab(.023, .0125, .015, -.014, H0 - .001, s * .021)); both(hand, e => new THREE.CapsuleGeometry(.0205 + e, .05, 8, 24).scale(1, 1, 1).rotateZ(Math.PI / 2).scale(1, .8, 1).translate(-.05, H0 + .001, 0));
  // sleeve end and wristband
  const ring = (r, len, x) => e => { const g = new THREE.CylinderGeometry(r + e, r * 1.08 + e, len + 2 * e, 36); return g.rotateZ(Math.PI / 2).scale(1, .86, 1).translate(x, H0 + .002, 0); }; both(hand, ring(.0245, .013, -.058), M.matte(cuff, .8)); both(hand, ring(.031, .08, -.112), M.matte(sleeve, .9)); add(hand, ring(.0318, .004, -.076)(0), line, false);
  const F = BASE.map(([x, z], i) => { const j = [], [a, b, c] = LEN[i]; let at = hand, off = V(x, H0 + .001, -s * -z); for (const [n, len] of [a, b, c].entries()) { const g = new THREE.Group(); g.position.copy(off); g.rotation.order = 'YZX'; at.add(g); both(g, cap(len, RAD[i] * (1 - .05 * n))); j.push(g); at = g; off = V(len, 0, 0);
      if (old && n < 2) for (const k of [-1, 1]) add(g, new THREE.TorusGeometry(RAD[i] * .985, .00034, 5, 16, .95 - .2 * k).rotateZ(Math.PI / 2 - (.95 - .2 * k) / 2).rotateY(Math.PI / 2).translate(len + k * .0014, .0002, 0), crease, false); }
    const nail = add(j[2], new THREE.SphereGeometry(1, 20, 12).scale(RAD[i] * .85, RAD[i] * .3, RAD[i] * .66), pale); nail.position.set(c + RAD[i] * .3, RAD[i] * .74, 0); nail.rotation.z = -.16; const d = add(j[2], new THREE.SphereGeometry(RAD[i] * 1.04, 20, 14), dust, false); d.position.set(c, -.0012, 0); powder.push(d); return j; });
  const T = []; { let at = hand, off = V(-.016, H0 - .002, s * .03); for (const [len, r] of [[.026, .0112], [.021, .0102], [.013, .0095]]) { const g = new THREE.Group(); g.position.copy(off); g.rotation.order = 'YZX'; at.add(g); both(g, cap(len, r)); T.push(g); at = g; off = V(len, 0, 0); } const nail = add(T[2], new THREE.SphereGeometry(1, 20, 12).scale(.0082, .0028, .0066), pale); nail.position.set(.0155, .0071, 0); nail.rotation.z = -.16; const d = add(T[2], new THREE.SphereGeometry(.0099, 20, 14), dust, false); d.position.set(.013, -.0012, 0); powder.push(d); }
  for (const [x, z, a, b] of [[.018, 0, .017, .031], [-.013, -s * .017, .02, .015], [-.012, s * .018, .021, .0135]]) { const d = add(hand, new THREE.SphereGeometry(1, 28, 16).scale(a, .0128, b).translate(x, H0 - .0009, z), dust, false); powder.push(d); }   // the ball of the hand and its two cushions: the hollow of the palm stays clean
  const blend = (A, B, u) => ({ f: A.f.map((q, i) => q.map((x, k) => lerp(x, B.f[i][k], u))), t: A.t.map((x, k) => lerp(x, B.t[k], u)), y: lerp(A.y, B.y, u) });
  const K = { group, POSES, opens: [], grips: [], tip(i = 0) { group.updateWorldMatrix(true, true); const j = i === 4 ? T[2] : F[i][2], len = i === 4 ? .013 : LEN[i][2], r = i === 4 ? .0095 : RAD[i] * .9; return j.localToWorld(V(len + r, 0, 0)); },
    set({ pose = 'rest', to = pose, u = 0, lift = 0, bend = 0, powder: p = 0 } = {}) { const P = blend(POSES[pose], POSES[to], u); hand.position.y = P.y;
      F.forEach((j, i) => { const [y, a, b, c] = P.f[i]; j[0].rotation.set(0, -s * -y, -(a + (i ? 0 : bend * .5 - lift))); j[1].rotation.z = -(b + (i ? 0 : bend)); j[2].rotation.z = -(c + (i ? 0 : bend * .5)); });
      const [y, d, r, b, c] = P.t; T[0].rotation.set(r, -s * y, -d); T[1].rotation.set(0, s * b, 0); T[2].rotation.set(0, s * c, 0); dust.opacity = Math.min(1, p); for (const m of powder) m.visible = p > .01; group.updateMatrixWorld(true); return K; } };
  return K.set();
}
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 1, color: '#cdc4b8' }); const names = ['rest', 'cock', 'flick', 'crooked', 'open', 'up'], K = build(ctx), S = 4; K.group.scale.setScalar(S); ctx.scene.add(K.group);   // four times as large: the studio's light and lens are made for bigger things
  const wood = new THREE.Mesh(new THREE.BoxGeometry(1.6, .04, 1), M.matte('#b98553', .8)); wood.position.set(0, -.021, 0); wood.receiveShadow = true; ctx.scene.add(wood);
  return { dur: 6, model: K.group, api: K, update(t) { const k = Math.min(5, Math.floor(t + 1e-6)); K.set({ pose: names[k], powder: k >= 4 ? 1 : 0 }); K.group.rotation.set(0, 0, k === 5 ? Math.PI / 2 - .1 : 0); K.group.position.set(k === 5 ? .05 : -.02, k === 5 ? .32 : 0, 0); ctx.setCam(k === 5 ? [2.0, .45, -.7] : [.75, 1.0, -1.7], [k === 5 ? .1 : .03, k === 5 ? .34 : .04, 0], 30); ctx.setFocus(1.4, { max: 0 }); } };
}
