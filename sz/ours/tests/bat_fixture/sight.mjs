#!/usr/bin/env node
// tests/bat_fixture/sight.mjs (Cons & Coins): how the rig's flat fists sit on the slanting handle, seen from the film's camera. No browser. From the workspace root (sz/ws), on an episode that has the module:
//   node ../ours/tests/bat_fixture/sight.mjs episodes/<slug> [frames]
// The rig draws a fist at ONE depth, 35 mm nearer than the handle's middle line at the palm (figure.js, zH). Three things put the handle in front of the fingers, and each fails here:
//   slope   the handle slants so much toward the camera that it comes nearer than the fist within the fist
//   head    the arm is drawn before the head (an arm behind the middle of the body), and the fist lies within the head's depth disc (1.5 head radii): the head's depth replaces the fist's
//   arm     the other arm is drawn later and its upper arm or forearm crosses the fist: the depth of that limb (one depth per limb, twice its width) replaces the fist's
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const EP = path.resolve(process.argv[2]), im = f => import(pathToFileURL(path.join(EP, f)).href), T = await im('../../node_modules/three/build/three.module.js'), PL = await im('props/cricket_bat_play.js'), { DIM } = await im('props/cricket_bat.js'), R6 = await im('cast/figure.js'), { CRICKET_KID } = await im('cast/in_cricket.js');
const G = { ...R6.G0, ...CRICKET_KID.G }, F = 1 / 30, K = { tap: [90 * F, 104 * F], lift: 112 * F, top: 127 * F, act: 136 * F, hit: 142 * F, thru: 151 * F }, V = (x, y, z) => new T.Vector3(x, y, z), ss = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const list = (/^\d/.test(process.argv[3] || '') ? process.argv[3] : '82,97,120,129,136,139,140,141,142,143,144,145,147,149,152,160,186').split(',').map(Number), bad = [];
for (const f of list) { const t = f * F, g = ss((t - K.act) / (K.thru + .7 - K.act)), u = ss(t / K.act), deg = 66 - 14 * u + 24 * g + .4 * t, cam = V(Math.cos(deg * Math.PI / 180), .06, Math.sin(deg * Math.PI / 180)).normalize();
  const r = PL.batting(G, t, K, {}), J = R6.solve(G, r.S), b = r.bat, z = p => -p.dot(cam), side = V(0, 1, 0).cross(cam).normalize(), up = cam.clone().cross(side), out = [], zMid = (z(J.N) + z(J.P)) / 2;
  const flat = p => [p.dot(side), p.dot(up)], info = {};
  for (const k of ['L', 'R']) { const pa = J['pa' + k], s = pa.clone().sub(b.end).dot(b.dir), on = b.end.clone().addScaledVector(b.dir, s), zH = Math.min(z(pa), z(on) - .035), half = G.handW / 2, over = Math.max(...[-1, 1].map(q => zH - z(b.end.clone().addScaledVector(b.dir, Math.max(0, s + q * half))) + DIM.r)) * 1000;
    const back = (z(J['el' + k]) + z(J['ha' + k])) / 2 > zMid + .03, d = pa.clone().sub(J.Hc), dist = Math.hypot(d.dot(side), d.dot(up)) / G.R, late = !back && z(pa) < z(J.Hc) - G.R * .25 && dist < 1.7, edge = dist - (half + .01) / G.R, lost = !late && edge < 1.5 && z(on) - DIM.r < z(J.Hc);
    if (over > 4) bad.push(`frame ${f}: hand ${k}: slope, the handle is ${over.toFixed(0)} mm in front of the fingers`); if (lost) bad.push(`frame ${f}: hand ${k}: head, the fist is drawn before the head and lies at ${dist.toFixed(2)} head radii from its middle`);
    info[k] = { group: back ? 0 : late ? 2 : 1, az: (z(J['el' + k]) + z(J['ha' + k])) / 2, pa, zb: z(on) - DIM.r, half };
    out.push(`${k} ${back ? 'back' : late ? 'late' : 'front'} ${dist.toFixed(2)} R, slope ${over.toFixed(0)} mm${lost ? ' LOST' : ''}`); }
  { const a = info.L, b2 = info.R, first = a.group !== b2.group ? (a.group < b2.group ? 'L' : 'R') : a.group === 2 ? 'L' : a.az >= b2.az ? 'L' : 'R', o = first === 'L' ? 'R' : 'L', q = info[first], P = flat(q.pa);
    for (const [m, n] of [['sh', 'el'], ['el', 'ha']]) { const A = flat(J[m + o]), B = flat(J[n + o]), dx = B[0] - A[0], dy = B[1] - A[1], u2 = Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / (dx * dx + dy * dy || 1))), dd = Math.hypot(P[0] - A[0] - dx * u2, P[1] - A[1] - dy * u2), zl = (z(J[m + o]) + z(J[n + o])) / 2;
      if (dd < G.wLimb + q.half * .7 && zl > q.zb) { bad.push(`frame ${f}: hand ${first}: arm, the ${m === 'sh' ? 'upper arm' : 'forearm'} of ${o} is drawn later and passes ${(dd * 1000).toFixed(0)} mm from the fist's middle`); out.push(`ARM over ${first}`); } } }
  if (process.argv.includes('--all')) console.log(f, out.join(' | ')); }
console.log(JSON.stringify({ ok: !bad.length, frames: list.length, lines: bad })); process.exit(bad.length ? 1 : 0);
