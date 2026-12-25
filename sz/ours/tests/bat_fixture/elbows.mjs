#!/usr/bin/env node
// tests/bat_fixture/elbows.mjs (Cons & Coins): works out the elbow table (ELB) of props/cricket_bat_play.js. No browser. From the workspace root (sz/ws), on an episode that has the module:
//   node ../ours/tests/bat_fixture/elbows.mjs episodes/<slug> [--write]     prints the table and its worst wrist; --write puts it into sz/ours/props/cricket_bat_play.js
// A hand on a bat leaves one freedom per arm: the elbow turns about the line shoulder-palm. For every moment of the drive this takes the turn that keeps the wrists straight, the elbow out of the
// body and off the face, and above all the whole path smooth (dynamic programming over time), so the fist never flips round the handle. Run it again whenever a pose in the table P changes.
import path from 'node:path'; import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const EP = path.resolve(process.argv[2]), im = f => import(pathToFileURL(path.join(EP, f)).href), T = await im('../../node_modules/three/build/three.module.js'), R6 = await im('cast/figure.js'), PL = await im('props/cricket_bat_play.js'), { DIM } = await im('props/cricket_bat.js'), { CRICKET_KID } = await im('cast/in_cricket.js');
const G = { ...R6.G0, ...CRICKET_KID.G }, K = { tap: [], lift: 0, top: .5, act: .8, hit: 1, thru: 1.3 }, V = (x, y, z) => new T.Vector3(x, y, z), N = 90, FPS = 60, M = Math.round(1.3 * FPS), cl = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x)), relu = (x, s) => Math.max(0, x / s) ** 2;
const table = {}, worst = {};
for (const k of ['L', 'R']) {
  const lay = []; for (let i = 0; i <= M; i++) { const r = PL.batting(G, i / FPS, K, { wild: 1 }), J = R6.solve(G, r.S), b = r.bat, F = r.frame, p = b.end.clone().addScaledVector(b.dir, DIM[k === 'L' ? 'top' : 'low']), A = J['sh' + k], l1 = G.ua, l2 = G.fa + G.handL * .42, d = p.clone().sub(A), D = cl(d.length(), .06, l1 + l2 - .001), n = d.normalize(),
      a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), m = A.clone().addScaledVector(n, a), e1 = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), ax = J.N.clone().sub(J.P).normalize(), w = V().crossVectors(b.dir, b.face);
    lay.push(Array.from({ length: N }, (_, j) => { const dir = e1.clone().applyAxisAngle(n, j / N * 2 * Math.PI), el = m.clone().addScaledVector(dir, h), f = p.clone().sub(el).normalize(), s = f.dot(b.dir), bend = Math.asin(Math.min(1, Math.abs(s))) * 57.3, hx = f.clone().addScaledVector(b.dir, -s).normalize(), re = el.clone().sub(J.P), front = re.dot(J.Fc), out = re.addScaledVector(ax, -re.dot(ax)).length();
      return { el, dir, bend, roll: Math.atan2(hx.dot(w), hx.dot(b.face)), c: 8 * relu(bend - 30, 25) + 4 * relu(.33 - el.distanceTo(J.Hc), .05) + 3 * relu(.17 - out, .05) + 2 * relu(el.y - A.y - .05, .05) + relu(.04 - front, .08) + (k === 'R' ? .5 : 0) * (1 + dir.dot(F.b)) }; })); }
  let C = lay[0].map(x => x.c); const B = [];
  for (let i = 1; i <= M; i++) { const nc = [], bk = []; for (let j = 0; j < N; j++) { let best = 1e9, bi = j; for (let g = 0; g < N; g++) { const P = lay[i - 1][g], Q = lay[i][j], de = P.el.distanceTo(Q.el); if (de > .1) continue; let dr = Q.roll - P.roll; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); const c = C[g] + Q.c + .6 * (de / .03) ** 2 + .8 * (dr / .25) ** 2; if (c < best) { best = c; bi = g; } } nc.push(best); bk.push(bi); } C = nc; B.push(bk); }
  let j = C.indexOf(Math.min(...C)); const pth = [j]; for (let i = M - 1; i >= 0; i--) { j = B[i][j]; pth.unshift(j); }
  const at = i => lay[i][pth[i]], W = [-2, -1, 0, 1, 2].map(q => Math.exp(-q * q / 3)), F = PL.batting(G, 0, K, { wild: 1 }).frame;   // a light smoothing over five steps, then every phase in equal parts
  worst[k] = Math.max(...pth.map((_, i) => at(i).bend)); const sm = i => { const s = V(); W.forEach((x, q) => s.addScaledVector(at(cl(i + q - 2, 0, M)).dir, x)); return s.normalize(); };
  table[k] = [[0, .5, 8], [.5, .8, 3], [.8, 1, 6], [1, 1.3, 9]].map(([a, b, n]) => Array.from({ length: n + 1 }, (_, q) => { const d = sm(Math.round((a + (b - a) * q / n) * FPS)); return [d.dot(F.b), d.y, d.dot(F.o)].map(x => +x.toFixed(2)); }));
}
const src = `const ELB = {\n${['L', 'R'].map(k => `  ${k}: ${JSON.stringify(table[k])},`).join('\n')}\n};`;
console.log(`most bend in the plan: top hand ${worst.L.toFixed(0)} deg, bottom hand ${worst.R.toFixed(0)} deg`);
if (process.argv.includes('--write')) { const f = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'props', 'cricket_bat_play.js'); writeFileSync(f, readFileSync(f, 'utf8').replace(/const ELB = \{[\s\S]*?\n\};/, src)); console.log('written: ' + f); } else console.log(src);
