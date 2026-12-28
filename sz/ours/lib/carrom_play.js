// lib/carrom_play.js (Cons & Coins): the hits of a carrom game, worked out once and the same on every run. Plain mathematics, no engine: discs that slide on a powdered board, knock each other, bounce off
// the frame and fall into the pockets. Positions are the board's own frame (props/carrom_board.js): x to the right, z towards the near player, metres, 0 0 = the middle.
//   const G = play({ coins: start(), striker: { x: 0, z: BASE }, shot: { angle, speed } })   angle: radians, 0 = away from the near player (-z), positive to the right (+x); speed m/s (a soft shot .8, a hard one 3)
//     → { dur, at(t) → { '<name>': { x, z, y, ry, pot } }, hits: [{ t, a, b, v }], potted: [{ t, name, pocket }], end: the coins as they lie (for the next shot) }
//   aim(coins, name, pocket, { x, z }) → { angle, cut } or null: the straight shot that sends that coin to that pocket (0 left far, 1 right far, 2 left near, 3 right near); null when it cannot be hit there
//   start(turn) → { 'queen', 'white 1..9', 'black 1..9' } in the opening flower
// Everything is a pure function of its arguments: any frame of the film can be drawn alone.
export const BOARD = { HALF: .37, POCKET: .02225, PC: .37 - .02225, COIN: .0155, STRIKER: .0205, BASE: .37 - .1015 - .0159, SY: .058 };
export const POCKETS = [[-BOARD.PC, -BOARD.PC], [BOARD.PC, -BOARD.PC], [-BOARD.PC, BOARD.PC], [BOARD.PC, BOARD.PC]];
const M = { coin: .0053, striker: .015 }, MU = .085 * 9.81, E_DISC = .93, E_WALL = .74, RATE = 240, SUB = 10;

export function start(turn = 0) {
  const d = 2 * BOARD.COIN + .0002, C = { queen: { x: 0, z: 0 } }; let w = 0, b = 0; const put = (white, r, a) => { C[white ? `white ${++w}` : `black ${++b}`] = { x: r * Math.sin(a + turn), z: -r * Math.cos(a + turn) }; };
  for (let i = 0; i < 6; i++) put(i % 2 === 0, d, i * Math.PI / 3);
  for (let i = 0; i < 6; i++) { put(i % 2 === 0, 2 * d, i * Math.PI / 3); put(i % 2 === 1, Math.sqrt(3) * d, (i + .5) * Math.PI / 3); }
  return C;
}

export function aim(coins, name, pocket, from) {
  const c = coins[name], p = POCKETS[pocket], R = BOARD.COIN + BOARD.STRIKER, dx = p[0] - c.x, dz = p[1] - c.z, l = Math.hypot(dx, dz), g = { x: c.x - dx / l * R, z: c.z - dz / l * R }, sx = g.x - from.x, sz = g.z - from.z, s = Math.hypot(sx, sz), cos = (sx * dx + sz * dz) / (s * l);
  return cos > .15 ? { angle: Math.atan2(sx, -sz), cut: Math.acos(Math.min(1, cos)), ghost: g } : null;
}

export function play({ coins = start(), striker = null, shot = { angle: 0, speed: 2 }, max = 8 } = {}) {
  const D = Object.entries(coins).filter(([, c]) => !c.pot).map(([name, c]) => ({ name, x: c.x, z: c.z, ry: c.ry || 0, vx: 0, vz: 0, w: 0, r: BOARD.COIN, m: M.coin })), gone = Object.entries(coins).filter(([, c]) => c.pot);
  if (striker) D.push({ name: 'striker', x: striker.x, z: striker.z, ry: 0, vx: Math.sin(shot.angle) * shot.speed, vz: -Math.cos(shot.angle) * shot.speed, w: 0, r: BOARD.STRIKER, m: M.striker });
  const hits = [], potted = [], T = new Map(D.map(d => [d.name, []])), h = 1 / (RATE * SUB), last = new Map(); let t = 0, n = 0;
  const rec = () => { for (const d of D) T.get(d.name).push([d.x, d.z, d.ry]); };
  rec();
  for (; t < max; ) {
    for (let k = 0; k < SUB; k++, t += h) {
      for (const d of D) { if (d.pot) continue; const v = Math.hypot(d.vx, d.vz); if (v > 0) { const q = Math.max(0, v - MU * h) / v; d.vx *= q; d.vz *= q; } d.w *= 1 - 3 * h; d.x += d.vx * h; d.z += d.vz * h; d.ry += d.w * h; }
      // a coin falls when its middle has passed the pocket's edge
      for (const d of D) { if (d.pot) continue; for (let p = 0; p < 4; p++) { const dx = d.x - POCKETS[p][0], dz = d.z - POCKETS[p][1]; if (dx * dx + dz * dz < BOARD.POCKET ** 2) { d.pot = { t, pocket: p, x: d.x, z: d.z, vx: d.vx, vz: d.vz, n: potted.filter(q => q.pocket === p).length }; d.vx = d.vz = 0; potted.push({ t, name: d.name, pocket: p }); } } }
      for (let i = 0; i < D.length; i++) for (let j = 0; j < i; j++) { const a = D[i], b = D[j]; if (a.pot || b.pot) continue; const dx = b.x - a.x, dz = b.z - a.z, R = a.r + b.r, q = dx * dx + dz * dz; if (q >= R * R) continue; const l = Math.sqrt(q) || 1e-9, nx = dx / l, nz = dz / l, over = R - l, s = a.m + b.m; a.x -= nx * over * b.m / s; a.z -= nz * over * b.m / s; b.x += nx * over * a.m / s; b.z += nz * over * a.m / s;
        const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn <= 0) continue; const J = (1 + (vn > .03 ? E_DISC : 0)) * vn * a.m * b.m / s, vt = -(a.vx - b.vx) * nz + (a.vz - b.vz) * nx; a.vx -= J * nx / a.m; a.vz -= J * nz / a.m; b.vx += J * nx / b.m; b.vz += J * nz / b.m; a.w += .10 * vt / a.r; b.w += .10 * vt / b.r;
        const key = a.name + b.name; if (vn > .04 && t - (last.get(key) ?? -1) > .03) { hits.push({ t, a: a.name, b: b.name, v: vn }); last.set(key, t); } }
      for (const d of D) { if (d.pot) continue; const L = BOARD.HALF - d.r; for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) if (Math.abs(d[p]) > L) { const o = p === 'x' ? 'z' : 'x'; if (Math.abs(d[o]) > BOARD.PC && Math.abs(d[p]) > BOARD.PC) continue; d[p] = Math.sign(d[p]) * L; if (d[v] * Math.sign(d[p]) > 0) { const s = Math.abs(d[v]); if (s > .05) hits.push({ t, a: d.name, b: 'frame', v: s }); d[v] *= -E_WALL; } } }
    }
    n++; rec(); if (D.every(d => d.pot || Math.hypot(d.vx, d.vz) < 1e-6)) break;
  }
  // the fall: into the middle of the pocket, down into the net, tilting, to rest on what lies there already
  const G = 9.81, drop = (d, u) => { const [px, pz] = POCKETS[d.pot.pocket], rest = -.0455 + .0085 * d.pot.n, y = Math.max(rest, -.5 * G * u * u), k = Math.min(1, u / .09), a = Math.atan2(px - d.pot.x + d.pot.vx * .02, pz - d.pot.z + d.pot.vz * .02), tilt = Math.sin(Math.min(1, u / .10) * Math.PI) * .55 + .12 * k; return { x: d.pot.x + (px - d.pot.x) * k, z: d.pot.z + (pz - d.pot.z) * k, y, tilt, dir: a }; };
  const dur = n / RATE + .25;
  const at = u => { const o = {}, f = Math.max(0, Math.min(n, u * RATE)), i = Math.floor(f), e = f - i; for (const d of D) { const L = T.get(d.name), A = L[i], B = L[Math.min(i + 1, L.length - 1)]; if (d.pot && u >= d.pot.t) o[d.name] = { ...drop(d, u - d.pot.t), ry: A[2], pot: d.pot.pocket + 1 }; else o[d.name] = { x: A[0] + (B[0] - A[0]) * e, z: A[1] + (B[1] - A[1]) * e, y: 0, ry: A[2] + (B[2] - A[2]) * e, tilt: 0, dir: 0, pot: 0 }; } for (const [name, c] of gone) o[name] = { ...c }; return o; };
  return { dur, at, hits, potted, end: at(dur) };
}
