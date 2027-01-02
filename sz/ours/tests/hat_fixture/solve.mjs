#!/usr/bin/env node
// tests/hat_fixture/solve.mjs (Cons & Coins): the two hat grips of props/in_hats.js solved on the rig, without a browser. From the workspace root (sz/ws), on an episode that has the module:
//   node ../ours/tests/hat_fixture/solve.mjs episodes/ex-cast-grip [who]     prints, per hat: how far the palm misses the grip, the handle to fist tunnel angle (40 at most), the wrist (62 at most), elbow and fist
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const EP = path.resolve(process.argv[2]), who = process.argv[3] || 'collegian', im = f => import(pathToFileURL(path.join(EP, f)).href);
const THREE = await im('../../node_modules/three/build/three.module.js'), R6 = await im('cast/figure.js'), H = await im('props/in_hats.js'), { CAST_IN, CAST_OPEN } = await im('cast/cast_in.js');
const def = CAST_IN[who] || CAST_OPEN[who], G = { ...R6.G0, ...def.G }, yaw = Math.PI / 2, f = v => v.toArray().map(x => x.toFixed(2)).join(' ');
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())))) * 180 / Math.PI;
let bad = 0;
for (const kind of Object.keys(H.HOLDS)) for (const [name, lift] of [['carried', 0], ['on the stand', -.08]]) {
  const at = H.gripAt(kind, R6, G, [0, 0, 0], yaw); at.y += lift;
  const S = R6.stand(G, [0, 0, 0], yaw, 0, { seed: 1 }), hand = H.hatHand(kind, at, yaw); S.hands = { R: hand };
  const J = R6.solve(G, S), line = deg(J.htR, hand.bar.b.clone().sub(hand.bar.a)), axis = Math.min(line, 180 - line), wrist = deg(J.haR.clone().sub(J.elR), J.hdR), miss = J.paR.distanceTo(at) * 1000;
  const ok = miss < 26 && axis <= 40 && wrist <= 62; bad |= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${kind} ${name}: miss ${miss.toFixed(0)} mm, axis ${axis.toFixed(0)} deg, wrist ${wrist.toFixed(0)} deg | grip ${f(at)} elbow ${f(J.elR)} shoulder ${f(J.shR)} thumb ${f(J.htR)}`);
}
process.exit(bad ? 1 : 0);
