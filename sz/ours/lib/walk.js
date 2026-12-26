// walk.js: the FULL-MODEL WALK of a library model (sz/ours/MODEL_STANDARD.md section 7): one camera goes through every room of the model and past every part that works,
// and each of them opens, turns or is pulled while it is in the picture. The walk film (tests/door_test ?part=<id>walk) and tools/walkcheck.mjs play the same walk.
//   api.walk = { legs: [{ name, keys: [[t, x, y, z, look x, y, z, fov], …] }, …], at: { '<opening>': seconds, … }, for?: seconds one motion takes (.9) }   model frame, times over the whole film
//   A cut stands between two legs (the camera of the next one starts elsewhere). Doors the camera passes are timed in `at`; every other opening is timed here: when it stands largest in the picture.
//   const W = walker(THREE, api) → { dur, leg(t), cam(t) → [x, y, z, lx, ly, lz, fov], k(t) → { name: 0..1 }, apply(t), starts }
export function walker(THREE, api) {
  const w = api.walk, opens = api.opens, g = api.group, LEN = w.for || .9, ss = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const dur = w.legs.at(-1).keys.at(-1)[0], legAt = t => { let i = 0; while (i < w.legs.length - 1 && t >= w.legs[i + 1].keys[0][0]) i++; return i; };
  // one smooth move through the keys of a leg (Catmull-Rom over uneven times, never standing)
  const cam = t => { const K = w.legs[legAt(t)].keys; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1] || a, h = Math.max(1e-6, b[0] - a[0]), u = Math.max(0, Math.min(1, (t - a[0]) / h)), p = K[i - 1], n = K[i + 2], u2 = u * u, u3 = u2 * u;
    return a.slice(1).map((v, j) => { const c = j + 1, q = b[c], m0 = p ? (q - p[c]) / (b[0] - p[0]) : (q - v) / h, m1 = n ? (n[c] - v) / (n[0] - a[0]) : (q - v) / h; return v * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + q * (-2 * u3 + 3 * u2) + m1 * h * (u3 - u2); }); };
  // when each part works: as given, else at the moment it is largest in the picture (angle from the middle < .8 of the half picture)
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), find = n => { let p = null; g.traverse(q => { if (!p && q.name === n) p = q; }); return p; }, starts = {}, C = new THREE.PerspectiveCamera(50, 9 / 16, .01, 100), v = new THREE.Vector3();
  const steps = []; for (let t = 0; t < dur; t += .1) { const c = cam(t), M = new THREE.PerspectiveCamera(c[6], 9 / 16, .01, 100); M.position.set(c[0], c[1], c[2]); M.lookAt(c[3], c[4], c[5]); M.updateMatrixWorld(true); steps.push([t, M]); }
  for (const o of opens) { if (w.at && o.name in w.at) { starts[o.name] = w.at[o.name]; continue; }
    const p = find(o.part), b = p ? new THREE.Box3().setFromObject(p).applyMatrix4(inv) : null; if (!b || b.isEmpty()) continue; const mid = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length(); let best = -1, bt = null;
    for (const [t, M] of steps) { const L = w.legs[legAt(t)].keys, lo = L[0][0], hi = L.at(-1)[0]; if (t < lo + .3 || t > hi - .5) continue; v.copy(mid).project(M); if (v.z > 1 || Math.abs(v.x) > .8 || Math.abs(v.y) > .8) continue; const s = size / mid.distanceTo(M.position); if (s > best) { best = s; bt = Math.max(lo + .05, Math.min(hi - LEN - .05, t - LEN / 2)); } }
    if (bt !== null) starts[o.name] = +bt.toFixed(2); }
  const back = { push: 1, pedal: 1 };   // what springs back when it is let go
  const k = t => Object.fromEntries(opens.map(o => { const t0 = starts[o.name]; if (t0 === undefined) return [o.name, 0]; const u = (t - t0) / LEN; return [o.name, back[o.motion] ? ss(u * 2.5) - ss((u - .6) * 2.5) : ss(u)]; }));
  const last = {}; const apply = (t, kk = k(t)) => { for (const o of opens) if (last[o.name] !== kk[o.name]) { o.set(kk[o.name]); last[o.name] = kk[o.name]; } };
  return { dur, len: LEN, leg: t => w.legs[legAt(t)].name, cam, k, apply, starts };
}
