// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_cave_shack.js: stone path, fence, the guard shack with a lantern and a signpost (helper of sets/desert_cave.js). Wood goes to GW, stone to GR / GS, the dark inside to GD.
import * as THREE from 'three';
import * as L from './desert_cave_layout.js';
import { rng, fbm, lerp, sst } from '../core/util.js';
import { C, mul, mix3, cbox, blob } from './desert_cave_kit.js';

const PAL = L.PAL, m4 = () => new THREE.Matrix4(), eu = new THREE.Euler();
const wd = C(PAL.wood), wdD = C(PAL.woodDark), wdL = C(PAL.woodLight), shg = C(PAL.shingle), shgD = C(PAL.shingleDark);

// ── one paving stone: an irregular rounded quad, bevelled top edge, the bottom sunk into the soil. (lx, lz) = unit axis of the width ──
function stone(G, R, cx, cz, lx, lz, hw, hl, cs, cd) {
  const m = 11, rot = (R() - .5) * .25, pw = lerp(2.7, 3.8, R()), hh = lerp(.04, .085, R()), gy = L.groundH(cx, cz), tx = (R() - .5) * .035, tz = (R() - .5) * .035, base = mul(mix3(cs, cd, R() * .9), lerp(.8, 1.1, R()));
  const pos = [], idx = [], ring = [], pts = [];
  for (let i = 0; i < m; i++) { const a = i / m * 6.2832 + rot, c = Math.cos(a), s = Math.sin(a), jr = 1 + (R() - .5) * .13; pts.push([Math.sign(c) * Math.pow(Math.abs(c), 2 / pw) * hw * jr, Math.sign(s) * Math.pow(Math.abs(s), 2 / pw) * hl * jr]); }
  const put = (a, b, y, k) => { pos.push(cx + lx * a - lz * b, y, cz + lz * a + lx * b); ring.push(k); };
  for (const [a, b] of pts) { const X = cx + (lx * a - lz * b) * 1.05, Z = cz + (lz * a + lx * b) * 1.05; pos.push(X, Math.min(L.groundH(X, Z), gy) - .05, Z); ring.push(0); }
  for (const [a, b] of pts) put(a, b, gy + hh - .026 + a * tx + b * tz, 1);
  for (const [a, b] of pts) { const q = 1 - .036 / Math.hypot(a, b); put(a * q, b * q, gy + hh + a * tx + b * tz, 2); }
  for (const [a, b] of pts) { const q = 1 - .1 / Math.hypot(a, b); put(a * q, b * q, gy + hh + .004 + a * tx + b * tz, 3); }
  put(0, 0, gy + hh + .007, 4);
  for (let k = 0; k < 3; k++) for (let i = 0; i < m; i++) { const j = (i + 1) % m, A = k * m + i, B = k * m + j, Cc = (k + 1) * m + j, D = (k + 1) * m + i; idx.push(A, Cc, B, A, D, Cc); }
  for (let i = 0; i < m; i++) idx.push(3 * m + i, 4 * m, 3 * m + (i + 1) % m);
  { const a = 3 * m * 3, b = 4 * m * 3, c = (3 * m + 1) * 3; if ((pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]) < 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; } }
  const K = [.42, .9, 1.12, 1.0, 1.0]; G.mesh(pos, idx, (k, x, y, z) => mul(base, K[ring[k]] * (.94 + .12 * fbm(x * 5, z * 5, 2))));
}

// ── path: rows of 3-4 stones along the whole length up to 8 m into the tunnel + a few stones from the shack door to the gap in the fence ──
export function buildPath(G, door, gap) {
  const R = rng(4711), cs = C(PAL.pathStone), cd = C(PAL.pathStoneDark); let sEnd = L.PATH_LEN - .3;
  for (let s = 0; s < L.PATH_LEN; s += .25) if (L.pathAt(s).z < L.CAVE.zFront - 8) { sEnd = s; break; }
  let s = .1;
  while (s < sEnd) { const rl = lerp(.55, .8, R()), p = L.pathAt(s + rl / 2), n = R() < .45 ? 4 : 3, W = L.PATH_W + .1, ws = []; let sum = 0, a = -W / 2 + (R() - .5) * .08;
    for (let i = 0; i < n; i++) { const w = lerp(.72, 1.28, R()); ws.push(w); sum += w; }
    for (let i = 0; i < n; i++) { const w = ws[i] / sum * W, c = a + w / 2, j = (R() - .5) * .08; a += w;
      stone(G, R, p.x - p.tz * c + p.tx * j, p.z + p.tx * c + p.tz * j, -p.tz, p.tx, (w - lerp(.05, .09, R())) / 2, (rl - lerp(.05, .09, R())) / 2, cs, cd); }
    s += rl; }
  const dx = gap.x - door.x, dz = gap.z - door.z, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / .5));
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, j = (R() - .5) * .16; stone(G, R, door.x + dx * t - dz / len * j, door.z + dz * t + dx / len * j, -dz / len, dx / len, lerp(.24, .33, R()), len / n / 2 - .05, cs, cd); }
}

// ── fence: leaning posts on both sides of the path, two rails; a gap in the west fence in front of the shack door ──
export function buildFence(G, gap) {
  const R = rng(905), off = L.PATH_W / 2 + .42, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let sEnd = 0, sg = 0, bd = 1e9; for (let s = 0; s < L.PATH_LEN; s += .2) { sEnd = s; if (L.pathAt(s).z < L.CAVE.zFront + 1.7) break; }
  for (let s = 0; s < sEnd; s += .1) { const p = L.pathAt(s), d = Math.hypot(p.x - gap.x, p.z - gap.z); if (d < bd) { bd = d; sg = s; } }
  const tone = () => mul(mix3(mix3(wd, wdL, R() * .7), wdD, R() * .45), lerp(.8, 1.08, R()));
  for (const side of [-1, 1]) {   // -1 west, +1 east
    let ss = []; for (let s = .45 + (side > 0 ? .8 : 0); s < sEnd; s += 1.9 + (R() - .5) * .3) ss.push(s);
    if (side < 0) { ss = ss.filter(s => Math.abs(s - sg) > 1.55); ss.push(sg - 1.05, sg + 1.05); ss.sort((a, b) => a - b); }
    const posts = ss.map(s => { const p = L.pathAt(s), o = off + (R() - .5) * .1, x = p.x - side * p.tz * o, z = p.z + side * p.tx * o, hp = lerp(.86, 1.04, R()), w = lerp(.095, .12, R());
      const M = m4().makeRotationFromEuler(eu.set((R() - .5) * .14, Math.atan2(p.tx, p.tz) + (R() - .5) * .3, (R() - .5) * .14)), ax = new THREE.Vector3(0, 1, 0).applyMatrix4(M), b = new THREE.Vector3(x, L.groundH(x, z) - .14, z), c = tone();
      cbox(G, m4().copy(M).setPosition(b.x + ax.x * (hp + .14) / 2, b.y + ax.y * (hp + .14) / 2, b.z + ax.z * (hp + .14) / 2), w, hp + .14, w, .014, (px, py) => mul(c, 1 - .3 * sst(.3, 1, -py / ((hp + .14) / 2))), { uo: R() * 4, vo: R() * 4 });
      return { s, b, ax, lat: new THREE.Vector3(-side * -p.tz, 0, -side * p.tx), w }; });
    for (let i = 0; i < posts.length - 1; i++) { const a = posts[i], b = posts[i + 1]; if (side < 0 && a.s < sg && b.s > sg) continue;
      for (const hr of [.4, .76]) { const ha = hr + .14 + (R() - .5) * .06, hb = hr + .14 + (R() - .5) * .06;
        const A = a.b.clone().addScaledVector(a.ax, ha).addScaledVector(a.lat, a.w / 2 + .02), B = b.b.clone().addScaledVector(b.ax, hb).addScaledVector(b.lat, b.w / 2 + .02);
        X.subVectors(B, A); const len = X.length(); X.normalize(); Z.crossVectors(X, up).normalize(); Y.crossVectors(Z, X).normalize();
        cbox(G, m4().makeBasis(X, Y, Z).multiply(m4().makeRotationX((R() - .5) * .25)).setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), len + .26, lerp(.075, .095, R()), .036, .008, tone(), { uo: R() * 4, vo: R() * 4 }); } }
  }
}

// ── guard shack: local x = along the ridge (width), -z = front wall with the door (faces the path), y up ──
export function buildShack(GW, GR, GD, mats, U) {
  const S = L.SHACK, R = rng(1940), W2 = S.w / 2, D2 = S.d / 2, WH = S.wall, cy = Math.cos(S.yaw), sy = Math.sin(S.yaw);
  let y0 = -1e9; for (const [a, b] of [[-W2, -D2], [W2, -D2], [-W2, D2], [W2, D2], [0, 0]]) y0 = Math.max(y0, L.groundH(S.x + a * cy + b * sy, S.z - a * sy + b * cy)); y0 += .06;
  const toW = (x, y, z) => new THREE.Vector3(S.x + x * cy + z * sy, y0 + y, S.z - x * sy + z * cy);
  const base = m4().makeRotationY(S.yaw).setPosition(S.x, y0, S.z);
  const lm = (x, y, z, rx = 0, ry = 0, rz = 0) => m4().copy(base).multiply(m4().makeRotationFromEuler(eu.set(rx, ry, rz)).setPosition(x, y, z));
  const tone = () => mul(mix3(mix3(wd, wdD, R() * .75), wdL, R() * .4), lerp(.78, 1.1, R())), uv = () => ({ uo: R() * 4, vo: R() * 4 });
  const beam = (x, y, z, sx, sy_, zParam, c, rx = 0, ry = 0, rz = 0, b = .009) => cbox(GW, lm(x, y, z, rx, ry, rz), sx, sy_, zParam, b, c || tone(), uv());
  const fill = (a, b, f) => { const n = Math.max(1, Math.round((b - a) / .2)), ws = []; let sum = 0, x = a; for (let i = 0; i < n; i++) { const w = lerp(.8, 1.2, R()); ws.push(w); sum += w; } for (const w of ws) { const pw = w / sum * (b - a); f(x + .006, x + pw - .006); x += pw; } };
  const plankX = (xa, xb, lo, hi, zc) => { const c = tone(), hh = (hi - lo) / 2, gr = lo < .3; cbox(GW, lm((xa + xb) / 2, (lo + hi) / 2, zc + (R() - .5) * .012, 0, 0, (R() - .5) * .01), xb - xa, hi - lo, .04, .007, (px, py) => mul(c, 1 - (gr ? .32 * sst(.2, 1, -py / hh) : 0)), uv()); };
  const DOOR = [-.1, .8, 1.92], WIN = [-1.3, -.68, 1.02, 1.58], x0 = -W2 + .075, x1 = W2 - .075, top = () => WH - .16 - R() * .02;
  // walls of single planks: the front with a door and a window, the back, two gables with a slanted cut
  fill(x0, WIN[0], (a, b) => plankX(a, b, .1, top(), -D2));
  fill(WIN[0], WIN[1], (a, b) => { plankX(a, b, .1, WIN[2], -D2); plankX(a, b, WIN[3], top(), -D2); });
  fill(WIN[1], DOOR[0], (a, b) => plankX(a, b, .1, top(), -D2));
  fill(DOOR[0], DOOR[1], (a, b) => plankX(a, b, DOOR[2], top(), -D2));
  fill(DOOR[1], x1, (a, b) => plankX(a, b, .1, top(), -D2));
  fill(x0, x1, (a, b) => plankX(a, b, .1, top(), D2));
  for (const sx of [-1, 1]) for (const [za, zb] of [[-D2 + .075, 0], [0, D2 - .075]]) fill(za, zb, (a, b) => { const zc = (a + b) / 2, hi = WH + S.rise * (1 - Math.abs(zc) / D2) - .2, k = -Math.sign(zc) * S.rise / D2, c = tone(), hh = (hi - .1) / 2;
    cbox(GW, lm(sx * W2 + (R() - .5) * .012, (.1 + hi) / 2, zc), .04, hi - .1, b - a, .007, (px, py) => mul(c, 1 - .32 * sst(.2, 1, -py / hh)), { ...uv(), warp: p => { if (p[1] > 0) p[1] += k * p[2]; return p; } }); });
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) beam(sx * W2, WH / 2, zParam * D2, .14, WH, .14);                         // corner posts
  for (const zParam of [-1, 1]) beam(0, .05, zParam * D2, S.w + .12, .1, .11);   // sill; the planks end 0.16 m below the rafters = a dark slit under the eave where the rafters vanish into the dark
  for (const sx of [-1, 1]) { beam(sx * W2, .05, 0, .11, .1, S.d); beam(sx * W2, WH - .055, 0, .1, .11, S.d); }
  // dark inside: a box up to the wall height and a prism under the roof (the dark shows through joints, the door, the window and the slit under the eave)
  cbox(GD, lm(0, WH / 2 + .02, 0), S.w - .1, WH, S.d - .1, .001, [0, 0, 0]);
  cbox(GD, lm(0, WH + (S.rise - .14) / 2, 0), S.w - .1, S.rise - .14, S.d - .1, .001, [0, 0, 0], { warp: p => { if (p[1] > 0) p[2] *= .03; return p; } });
  // door: frame and lintel; window: frame, cross, open shutter; a bench
  for (const x of [DOOR[0], DOOR[1]]) beam(x, DOOR[2] / 2, -D2 - .03, .09, DOOR[2], .08);
  beam((DOOR[0] + DOOR[1]) / 2, DOOR[2] + .045, -D2 - .03, DOOR[1] - DOOR[0] + .22, .1, .085);
  const wx = (WIN[0] + WIN[1]) / 2, wy = (WIN[2] + WIN[3]) / 2, ww = WIN[1] - WIN[0], wh = WIN[3] - WIN[2];
  for (const s of [-1, 1]) { beam(wx, wy + s * (wh / 2 + .03), -D2 - .03, ww + .16, .07, .065); beam(wx + s * (ww / 2 + .03), wy, -D2 - .03, .07, wh, .065); }
  beam(wx, wy, -D2 - .01, .032, wh, .03); beam(wx, wy, -D2 - .01, ww, .032, .03);
  { const hinge = lm(WIN[1] + .09, wy, -D2 - .05, 0, .2, 0); for (let i = 0; i < 3; i++) cbox(GW, m4().copy(hinge).multiply(m4().makeTranslation(.065 + i * .128, (R() - .5) * .015, 0)), .122, wh + .08, .028, .006, tone(), uv());
    for (const s of [-1, 1]) cbox(GW, m4().copy(hinge).multiply(m4().makeTranslation(.19, s * .2, -.024)), .37, .06, .02, .005, tone(), uv()); }
  beam(-1.0, .45, -D2 - .4, 1.08, .045, .3); beam(-1.4, .215, -D2 - .4, .06, .43, .26); beam(-.6, .215, -D2 - .4, .06, .43, .26); beam(-1.0, .2, -D2 - .4, .8, .05, .04);
  // roof: rafters with protruding ends, dark sheathing, thick shingles in rows, ridge
  const A = Math.atan(S.rise / D2), cA = Math.cos(A), sA = Math.sin(A), SL = (D2 + S.eave) / cA, RY = WH + S.rise, RW = S.w + 2 * S.gable, NR = 10, RD = .15, rx_ = i => -(RW / 2 - .05) + i * (RW - .1) / (NR - 1);
  const sm = (sg, x, dv, perp, tilt = 0, yj = 0) => { const M = m4().makeBasis(new THREE.Vector3(sg, 0, 0), new THREE.Vector3(0, cA, sg * sA), new THREE.Vector3(0, -sA, sg * cA));
    if (tilt || yj) M.multiply(m4().makeRotationFromEuler(eu.set(tilt, yj, 0))); M.setPosition(x, RY - sA * dv + cA * perp, sg * (cA * dv + sA * perp)); return m4().copy(base).multiply(M); };
  beam(0, RY - .1, 0, RW + .1, .16, .09);
  for (const sg of [-1, 1]) {
    for (let i = 0; i < NR; i++) cbox(GW, sm(sg, rx_(i), (SL + .1) / 2, RD / 2), .07, RD, SL + .1, .008, tone(), uv());
    cbox(GW, sm(sg, 0, SL / 2, RD + .014), RW, .028, SL, .004, mul(wdD, .3), uv());
    const rows = 9, expo = (SL + .04) / rows, tau = .1, thk = .044;
    for (let r = 0; r < rows; r++) { const len = r === 0 ? expo + .03 : expo * 1.72; let x = -RW / 2 - .04, first = true;
      while (x < RW / 2 + .03) { let w = first && r % 2 ? lerp(.1, .17, R()) : lerp(.2, .36, R()); first = false; if (x + w > RW / 2 + .05) w = RW / 2 + .05 - x; if (w < .06) break;
        const c = mul(mix3(shg, shgD, R() * .8), lerp(.7, 1.16, R())), lj = len + (R() - .5) * .03, butt = (r + 1) * expo + .03 + (R() - .5) * .025;
        cbox(GW, sm(sg, x + w / 2, butt - lj / 2, RD + .028 + thk / 2 + (lj / 2) * Math.sin(tau) + R() * .006, -tau + (R() - .5) * .03, (R() - .5) * .04), w - lerp(.008, .018, R()), thk, lj, .008, c, { ...uv(), edge: 1.22 }); x += w; } }
    cbox(GW, sm(sg, 0, .08, RD + .028 + thk + .04, .07), RW + .12, .03, .21, .006, mul(shgD, .95), uv());
  }
  // stone footing around the walls and a step in front of the door
  const stoneC = (t, w) => (x, y, z, ny, hr) => mul(mix3(C(PAL.pathStoneDark), C(PAL.pathStone), w), .8 * t * lerp(.55, 1, sst(0, .35, hr)) * (.9 + .2 * fbm(x * 3, z * 3 + y * 4, 2)));
  const ring = []; for (let x = -W2 - .02; x <= W2 + .03; x += .38) ring.push([x, -D2 - .05, 0], [x, D2 + .05, 0]); for (let z = -D2 + .3; z <= D2 - .25; z += .38) ring.push([-W2 - .05, z, 1.5708], [W2 + .05, z, 1.5708]);
  ring.forEach(([x, z, r], i) => { if (r === 0 && z < 0 && x > DOOR[0] - .1 && x < DOOR[1] + .1) return; const w = toW(x + (R() - .5) * .05, -.03, z + (R() - .5) * .03);
    blob(GR, { c: [w.x, w.y, w.z], r: [lerp(.17, .23, R()), lerp(.11, .15, R()), lerp(.12, .17, R())], yaw: S.yaw + r + (R() - .5) * .3, seed: i * 4.3 + 200, detail: 2, lump: .22, chips: 3, cut: .7, col: stoneC(lerp(.8, 1.05, R()), R() * .6) }); });
  { const w = toW((DOOR[0] + DOOR[1]) / 2, -.04, -D2 - .26); blob(GR, { c: [w.x, w.y, w.z], r: [.56, .1, .3], yaw: S.yaw, seed: 333, detail: 3, lump: .12, chips: 2, cut: .5, col: stoneC(.95, .2) }); }
  // lantern on a bracket by the door: iron, glowing glass, warm point light
  const lg = new THREE.Group(); lg.matrixAutoUpdate = false; lg.matrix.copy(base); lg.name = 'lantern';
  const LP = new THREE.Vector3(1.45, 1.6, -D2 - .26), iron = mats.iron, glassMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#2a1c10'), emissive: new THREE.Color(PAL.lanternGlow), emissiveIntensity: 7, roughness: .5, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = mat === iron; lg.add(m); return m; };
  add(new THREE.BoxGeometry(.022, .022, .36), iron, LP.x, LP.y + .34, -D2 - .16);
  add(new THREE.BoxGeometry(.016, .016, .3), iron, LP.x, LP.y + .245, -D2 - .13, -.8);
  add(new THREE.CylinderGeometry(.006, .006, .13, 6), iron, LP.x, LP.y + .275, LP.z);
  add(new THREE.TorusGeometry(.068, .005, 6, 20, Math.PI), iron, LP.x, LP.y + .075, LP.z).scale.y = 2.05;
  add(new THREE.CylinderGeometry(.064, .072, .03, 12), iron, LP.x, LP.y - .1, LP.z);
  add(new THREE.CylinderGeometry(.05, .062, .045, 12), iron, LP.x, LP.y - .066, LP.z);
  add(new THREE.LatheGeometry([[.036, -.05], [.052, -.02], [.056, .01], [.048, .04], [.034, .062]].map(p => new THREE.Vector2(p[0], p[1])), 14), glassMat, LP.x, LP.y, LP.z);
  add(new THREE.CylinderGeometry(.03, .064, .035, 12), iron, LP.x, LP.y + .078, LP.z);
  add(new THREE.CylinderGeometry(.02, .024, .04, 10), iron, LP.x, LP.y + .112, LP.z);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; add(new THREE.CylinderGeometry(.004, .004, .15, 5), iron, LP.x + Math.cos(a) * .064, LP.y - .008, LP.z + Math.sin(a) * .064); }
  const light = new THREE.PointLight(new THREE.Color(1, .68, .34), 5, 11, 2); light.position.set(LP.x, LP.y, LP.z - .12); lg.add(light);
  const update = t => { const k = U.lamps.value * (1 + .05 * Math.sin(t * 8.7) + .035 * Math.sin(t * 21.3 + 1.1) + .02 * Math.sin(t * 37.9 + 2.3)); light.intensity = 5 * k; glassMat.emissiveIntensity = 7 * k; };
  // spots under the eaves (for small animals): a row under the front eave (between the rafters, under the sheathing) and under the overhang of the north gable
  // (body centre 0.15 m; they hang just under the slit in front of the top ends of the planks, so they read against the light wood, not against the dark)
  const front = [], gable = [];
  for (let b = 0; b < NR - 1; b++) { const xa = rx_(b) + .115, xb = rx_(b + 1) - .115; for (let k = 0; k < 4; k++) front.push(toW(lerp(xa, xb, k / 3), WH - .225 + (k % 2 ? .025 : 0) + (R() - .5) * .02, -(D2 + (k % 2 ? .25 : .115) + (R() - .5) * .02))); }
  for (const z of [-1.15, -.98, -.81, -.64, -.47, -.3, -.13, .13, .3, .47, .64, .81]) gable.push(toW(-(W2 + .115), WH + S.rise * (1 - Math.abs(z) / D2) - .265, z));
  // signpost by the path (an arrow toward the cave)
  { const sx = -1.78, zParam = 2.6, M = m4().makeRotationFromEuler(eu.set(.04, 1.77, -.05)).setPosition(sx, L.groundH(sx, zParam) - .15, zParam), at = (x, y, z, rz = 0) => m4().copy(M).multiply(m4().makeRotationZ(rz).setPosition(x, y, z));
    cbox(GW, at(0, .8, 0), .085, 1.6, .085, .012, tone(), uv());
    cbox(GW, at(.02, 1.34, .058, .04), .5, .2, .03, .006, tone(), uv()); cbox(GW, at(.35, 1.353, .058, .04), .16, .2, .03, .006, tone(), { ...uv(), warp: p => { if (p[0] > 0) p[1] *= .06; return p; } });
    cbox(GW, at(-.03, 1.08, .058, -.05), .4, .15, .028, .006, tone(), uv()); }
  const door = toW((DOOR[0] + DOOR[1]) / 2, 0, -D2), out = toW((DOOR[0] + DOOR[1]) / 2, 0, -D2 - 4.2);
  return { lantern: lg, update, door, gapRef: out, walkFrom: toW((DOOR[0] + DOOR[1]) / 2, 0, -D2 - .68), walkTo: toW((DOOR[0] + DOOR[1]) / 2, 0, -D2 - 2.3), spots: { front, gable, lantern: toW(LP.x, LP.y, LP.z), door } };
}
