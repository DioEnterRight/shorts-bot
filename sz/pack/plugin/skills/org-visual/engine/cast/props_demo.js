// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/props_demo.js: demo sheet of the acting moves with props in ./acting.js (1.1.1) in the studio (module query ?m=cast/props_demo; t = frame index).
// Export: demo(ctx) → { dur, update(t) }. Frames:
//   0 hand over: holding a jug, then give + take pairs at u .25 / .5 (the pass) / .8 (the taker holds it)
//   1 drink, toast, laugh, nod, friendly wave: drink u .15 / .5 (head back, jug tipped), drink with both hands, toast at the top, laugh, laugh with hands on the belly, nod, wave({ low })
//   2 close-up: a toast with a clink between two characters (o.to, the upstage hands) · 3 close-up: drinking at u .2 / .5 / .5 with both hands
// Pattern for a film: S = over(stand(...), give(u, { to })); p.draw(S); inHand(p, 'R', jug, S). The taker runs take(u, { to }) with the same u; the jug is visible only in the hand whose S.holds is true.
// Characters come from CAST in ./costumes.js. Everything is a pure function of t.
import * as THREE from 'three';
import * as R6 from './figure.js';
import * as A from './acting.js';
import { CAST, exOf } from './costumes.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), FR = Math.PI / 2;
// a clay jug (about 26 cm tall) built for inHand: origin = the handle (the grip), +X forward, +Z toward the holding hand, the body on the -Z side
function jug(ctx, col = '#b8693e') {
  const g = new THREE.Group(), b = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: .85 }), dark = new THREE.MeshStandardMaterial({ color: '#5a2e18', roughness: .9 });
  const pts = [[0, 0], [.055, 0], [.075, .04], [.085, .1], [.075, .16], [.05, .2], [.045, .235], [.055, .26], [.05, .265]].map(([r, y]) => new THREE.Vector2(r, y - .1));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), m); body.castShadow = body.receiveShadow = true; b.add(body);
  const lip = new THREE.Mesh(new THREE.CircleGeometry(.046, 16), dark); lip.rotation.x = -Math.PI / 2; lip.position.y = .158; b.add(lip);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.083, .006, 6, 24), dark); band.rotation.x = FR; band.position.y = .02; b.add(band);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(.045, .011, 8, 16, Math.PI), m); hd.position.set(0, .07, .085); hd.rotation.set(0, FR, FR); hd.castShadow = true; b.add(hd);
  b.position.z = -.125; g.add(b); g.position.y = -10; ctx.scene.add(g); return g;
}

export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 2.2, color: '#cdc4b8' });
  const W = ['hero', 'stoker', 'fireman', 'mayor', 'nurse', 'old', 'captain', 'engineer'].filter(k => CAST[k]);
  const PU = Array.from({ length: 8 }, (_, i) => R6.make(ctx, CAST[W[i % W.length]])), JG = Array.from({ length: 8 }, () => jug(ctx));
  const E = (i, n) => R6.expr(exOf(CAST[W[i % W.length]], n, R6.EX));
  const xs = (n, sp) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * sp);
  const rowCam = (x0, x1, y0, y1, o = {}) => { const fov = o.fov ?? 16, t = Math.tan(fov * Math.PI / 360), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, D = Math.max((x1 - x0) / 2 / (t * 1080 / 1920), (y1 - y0) / 2 / t) * 1.04;
    return [[cx, cy + .3, D], [cx, cy, 0], fov]; };
  const st = (i, x, yaw, z = 0) => R6.stand(PU[i].G, [x, 0, z], yaw, 1 + i);
  const F = [];
  { // 0 hand over: hold, then three give/take pairs (giver left, taker right, facing each other, turned a little to the camera)
    const P = []; const x = [-3.55, -2.2, -1.05, -.6, .55, 1.0, 2.15];
    P.push([0, { ...A.over(st(0, x[0], FR - .3), A.hold()), E: E(0, 'smile') }]);
    [[.25, 1], [.5, 3], [.8, 5]].forEach(([u, i]) => { const a = V3(x[i], 0, 0), b = V3(x[i + 1], 0, 0), to = A.handoff(a, b);
      P.push([i, { ...A.over(st(i, x[i], .35), A.give(u, { to })), E: E(i, 'smile') }]);
      P.push([i + 1, { ...A.over(st(i + 1, x[i + 1], Math.PI - .35), A.take(u, { to, side: 'L' })), E: E(i + 1, u > .6 ? 'grin' : 'surprise') }]); });
    F.push({ cam: rowCam(-4.1, 2.75, -.05, 2.3), P, label: 'hold, give / take' }); }
  { // 1 drink, toast, laugh, nod, friendly wave
    const x = xs(8, 1.12), P = [];
    P.push([0, { ...A.over(st(0, x[0], FR - .35), A.drink(.15)), }]);
    P.push([1, { ...A.over(st(1, x[1], FR - .35), A.drink(.5)) }]);
    P.push([2, { ...A.over(st(2, x[2], FR - .35), A.drink(.5, { two: true })) }]);
    P.push([3, { ...A.over(st(3, x[3], FR - .2), A.toast(.45)), E: E(3, 'grin') }]);
    P.push([4, { ...A.over(st(4, x[4], FR), A.laugh(.31)) }]);
    P.push([5, { ...A.over(st(5, x[5], FR), A.laugh(.42, { belly: true })) }]);
    P.push([6, { ...A.over(st(6, x[6], FR - .2), A.nod(.25)), E: E(6, 'smile') }]);
    P.push([7, { ...A.over(st(7, x[7], FR + .25), A.wave(.1, { low: true, side: 'L' })), E: E(7, 'smile') }]);
    F.push({ cam: rowCam(x[0] - .6, x[7] + .6, -.05, 2.35), P, label: 'drink, toast, laugh, nod, wave low', jugs: [0, 1, 2, 3] }); }
  { // 2 close-up: clink and drink
    // the upstage hand (away from the camera) raises the jug, so the arm never crosses the face
    const P = [], a = V3(-.95, 0, 0), b = V3(-.15, 0, 0), to = A.handoff(a, b, { h: 1.42 });
    P.push([0, { ...A.over(st(0, a.x, .55), A.toast(.45, { to: to.clone().add(V3(-.05, 0, 0)), side: 'L' })), E: E(0, 'grin') }]);
    P.push([1, { ...A.over(st(1, b.x, Math.PI - .55), A.toast(.45, { to: to.clone().add(V3(.05, 0, 0)), side: 'R' })), E: E(1, 'laugh') }]);
    F.push({ cam: [[-.55, 1.3, 5.2], [-.55, 1.12, 0], 28], P, label: 'clink' }); }
  { // 3 close-up: drinking, three phases (the head goes back while the jug tips; swallows at u .45 and .62)
    const P = [[0, { ...A.over(st(0, -.75, FR - .7), A.drink(.2)) }], [1, { ...A.over(st(1, 0, FR - .7), A.drink(.5)) }], [2, { ...A.over(st(2, .8, FR - .7), A.drink(.5, { two: true })) }]];
    F.push({ cam: [[.02, 1.3, 6.4], [.02, 1.1, 0], 28], P, label: 'drink' }); }

  let cur = -1;
  return { dur: F.length, update(t) {
    const i = Math.max(0, Math.min(F.length - 1, Math.floor(t + 1e-6))), f = F[i];
    ctx.setCam(...f.cam); ctx.setFocus(8, { max: 0 });
    const on = new Map(f.P); cur = i;
    PU.forEach((p, k) => { const S = on.get(k); p.draw(S || { on: false }, { t }); const j = JG[k];
      if (!S || S.holds === undefined) { j.visible = false; return; }
      A.inHand(p, null, j, S); });
  } };
}
