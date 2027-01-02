// the follow camera and the camera measurement in numbers (no browser): prints one JSON line, read by tests/test_camera_plan.py
import { ride } from '../lib/camera_ride.js'; import { cameraReport, onScreen, arc } from '../tools/camera_rules.mjs';
const H = [0, .8, 0], base = t => [.3 * Math.sin(t / 6), 1.5, 3, 0, 1.1, 0, 46], hit = 4, land = 4.8;                    // a hand strikes a disc at 4 s; it flies 2.6 m to the side and lands at 4.8 s
const disc = t => { const u = Math.max(0, Math.min(1, (t - hit) / (land - hit))); return [2.6 * u, .8 + 1.2 * u * (1 - u), -.4 * u]; };
const beats = [{ t0: 3, t1: hit, on: H, side: 60, d: .55, h: .2, fov: 40 }, { t0: hit, t1: 6, on: disc, side: [60, 130], d: [.6, 1.4], h: .35, fov: 46 }];
const go = ride(base, beats), DT = 1 / 60, P = Array.from({ length: 600 }, (_, i) => go(i * DT)), dir = C => { const d = [0, 1, 2].map(k => C[k + 3] - C[k]), l = Math.hypot(...d); return d.map(v => v / l); };
const V = P.slice(1).map((c, i) => Math.hypot(...[0, 1, 2].map(k => c[k] - P[i][k])) / DT), W = P.slice(1).map((c, i) => Math.acos(Math.min(1, dir(c).reduce((s, v, k) => s + v * dir(P[i])[k], 0))) * 180 / Math.PI / DT);
const step = a => Math.max(...a.slice(1).map((v, i) => Math.abs(v - a[i])));
const see = (cam, f) => { const T = Array.from({ length: 48 }, (_, i) => hit + i * (land - hit) / 47).map(t => onScreen([...cam(t).slice(0, 3), ...dir(cam(t)), cam(t)[6]], f(t))); return Math.max(...T.map(q => q ? Math.max(Math.abs(q[0]), Math.abs(q[1])) : 9)); };
const bad = f => { try { f(); return ''; } catch (e) { return e.message; } };
// a film for the measurement: three people in a row, one disc; the camera waits (flat) or rides
const film = (cam, spread) => { const dt = .1, rows = Array.from({ length: 100 }, (_, k) => { const t = k * dt, C = cam(t), c = [...C.slice(0, 3), ...dir(C), C[6]], p = disc(t), who = spread ? [[0, 1, 0], [3, 1, -2], [-2, 1, 2.5]] : [[-.6, 1, 0], [0, 1, -.1], [.6, 1, 0]];
    const inF = q => { const s = onScreen(c, q); return !!s && Math.abs(s[0]) <= .98 && Math.abs(s[1]) <= .98; };
    return { t, cam: c, F: who.map(q => ({ ex: true, pel: q, inF: inF(q), occ: false })), I: [{ v: true, c: p, d: .08, hd: t < hit ? .03 : 1 }] }; });
  return cameraReport({ rows, figs: ['elder', 'nurse', 'hero'], items: ['striker one'], words: [[0, 3.9, 'l1'], [4, 6, 'l2'], [6.1, 9.9, 'l3']], dt, plan: { lines: [{ line: 'l1', follow: null }, { line: 'l2', follow: 'striker' }, { line: 'l3', follow: 'ghost' }] } }); };
const circle = ride(base, [...beats, { t0: 6.6, t1: 9.9, on: [0, 1.1, 0], side: [200, 260], d: 1.6, h: .3 }]);
console.log(JSON.stringify({ vmax: Math.max(...V), wmax: Math.max(...W), vstep: step(V), wstep: step(W), before: P[0], base0: base(0), after: P[590], base590: base(590 * DT), hand: Math.hypot(...[0, 1, 2].map(k => go(3.6)[k + 3] - H[k])), rideSees: see(go, disc), waitSees: see(base, disc),
  near: Math.min(...P.map(c => Math.hypot(c[0] - c[3], c[2] - c[5]))), overlap: bad(() => ride(base, [beats[0], { ...beats[1], t0: 3.5 }])), empty: bad(() => ride(base, [{ ...beats[0], t1: 3 }])), fixed: ride(base(0), [])(5), arc: [arc([350, 10]), arc([0, 90, 180])],
  room: Math.min(...Array.from({ length: 100 }, (_, i) => ride(base, beats, { inside: (x, y, z) => [Math.max(-.5, x), y, z] })(i / 10)[0])), flat: film(base, false), good: film(circle, true) }));
