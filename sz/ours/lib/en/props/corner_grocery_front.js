// props/corner_grocery_front.js: the outside of the corner grocery: brick walls (real bricks in relief near the street, the same bricks as a texture further back), the joinery, stone and ironwork of
// corner_grocery_front_mesh.js (made by blender/corner_grocery_front.py), a striped awning that folds on its arms, the gilt sign, the goods behind the glass, bushes, crates and the A-board.
//   await front(ctx, K, { name })      fills K (corner_grocery_kit.js)
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
import * as MESH from './corner_grocery_front_mesh.js';
import { unpack } from '../lib/meshpack.js';
import { DIM } from './corner_grocery_dims.js';
const { THREE, G, rng } = M, PI = Math.PI, RAD = PI / 180, { X, WALL, D, F, C, DOOR_Z, DOOR_W, DOOR_H } = DIM, OX = X + WALL;
// the bond: 27 bricks to the front, 44 courses between the stone foot and the coping; the opening in the front wall
const BM = 2 * OX / 27, Y0 = .4, YT = 4.47, BH = (YT - Y0) / 44, XO = 3.1, HEAD = 2.97, JOINT = .011, PROUD = .011;

// ── bricks: 8 across, 24 courses high; every brick its own tone, rounded edges, pits; pale sunk mortar ──
const brickM = () => M.memo('grocery bricks 4', () => {
  const tones = ['#8d4a3b', '#97503e', '#7f4034', '#a25a44', '#8a4436', '#74392f', '#9c5540', '#86463a', '#653329', '#a9654d'].map(M.rgb), mort = M.rgb('#c2b19c'), N = 1024;
  const t = M.bake(N, (u, v) => { const r = Math.floor(v * 24), x = u * 8 + (r % 2) * .5, c = Math.floor(x) % 8, fx = (x - Math.floor(x)) * BM, fy = (v * 24 - r) * BH, q = M.hash2(c * 3.7 + 1, r * 5.3 + 2), q2 = M.hash2(c + 11, r + 31), wob = (M.vnoise(u * 190, v * 190) - .5) * .006;
    const e = Math.min(fx, BM - fx, fy, BH - fy) + wob, k = M.sst(JOINT * .45, JOINT * .45 + .005, e), rnd = M.sst(JOINT * .45, JOINT * .45 + .013, e), a = M.vnoise(fx * 60 + c * 17, fy * 70 + r * 13), b = M.vnoise(fx * 260 + c * 7, fy * 260 + r * 3), pit = M.sst(.74, .84, M.vnoise(fx * 150 + q * 90, fy * 150 + q2 * 70)), lime = M.sst(.62, .9, M.vnoise(fx * 18 + q * 40, fy * 26 + q2 * 50));
    let col = M.mul(tones[Math.floor(q * 9.99)], (.84 + .3 * q2) * (.78 + .3 * a + .16 * b) * (1 - .35 * pit) * (.86 + .14 * rnd)); col = M.mixc(col, [.66, .55, .47], lime * .16); const mo = M.mul(mort, .72 + .3 * M.vnoise(u * 330, v * 330) + .1 * a);
    return [...M.mixc(mo, col, k), k * (.62 + .22 * rnd + .1 * a + .08 * b - .16 * pit) + (1 - k) * (.18 + .1 * M.vnoise(u * 300 + 9, v * 300)), k ? .74 + .14 * b + .08 * lime - .06 * q : .95]; }, { strength: 7.5, rough: true });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, vertexColors: true, envMapIntensity: .75, color: '#e4e0e2' }); });

function bricks(K) {
  const R = rng(41), P = [], N = [], U = [], CO = [], w = 8 * BM, h = 24 * BH;
  // soot and splash: darker under the coping and at the foot, streaks of rain
  const age = (a, y) => { const s = M.vnoise(a * 2.3 + 7, y * .35), b = M.vnoise(a * .7, y * .9 + 3); return (.8 + .26 * b) * (1 - .40 * M.sst(YT - .8, YT, y) * (.4 + s)) * (1 - .42 * M.sst(Y0 + .8, Y0 - .1, y) * (.5 + b)) * (1 - .26 * M.sst(.55, .8, s)); };
  // a wall's own frame: at(a, y, out) → world, a runs along the wall from the street corner
  const walls = [{ n: [0, 0, 1], at: (a, y, o) => [a - OX, y, o], ph: 0 }, { n: [-1, 0, 0], at: (a, y, o) => [-OX - o, y, -a], ph: 1 }, { n: [1, 0, 0], at: (a, y, o) => [OX + o, y, -a], ph: 1 }];
  const quad = (W, p, n, uv, k) => { const v = i => new THREE.Vector3(...p[i]), f = v(1).sub(v(0)).cross(v(2).sub(v(0))), o = f.x * n[0] + f.y * n[1] + f.z * n[2] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of o) { P.push(...p[i]); N.push(...n); U.push(...uv[i]); CO.push(k[i], k[i], k[i]); } };
  // the bed: the wall behind the bricks, drawn with the same bricks (seen in the joints near the street, as the wall itself further back)
  const bed = (W, a0, a1, y0, y1, o) => { const na = Math.max(1, Math.round((a1 - a0) / .55)), ny = Math.max(1, Math.round((y1 - y0) / .5)); for (let i = 0; i < na; i++) for (let j = 0; j < ny; j++) { const a = a0 + (a1 - a0) * i / na, b = a0 + (a1 - a0) * (i + 1) / na, c = y0 + (y1 - y0) * j / ny, d = y0 + (y1 - y0) * (j + 1) / ny, q = [[a, c], [b, c], [b, d], [a, d]];
    quad(W, q.map(([s, y]) => W.at(s, y, o)), W.n, q.map(([s, y]) => [(s + W.ph * BM / 2) / w, (y - Y0) / h]), q.map(([s, y]) => age(s, y))); } };
  // one brick: a face and four sloping edges, a little out of line; it takes the picture of any brick of its kind
  const brick = (W, a, b, y0, y1, c0) => { const j = JOINT * .32, e = .006, o = PROUD + (R() - .5) * .004, t = (R() - .5) * .004, ti = (R() - .5) * .003, A = a + (a === 0 ? -PROUD : j), B = b - j, C0 = y0 + j, D0 = y1 - j, r = Math.floor(R() * 12) * 2, c = Math.floor(R() * 8), full = b - a > BM * .7;
    const sx = (c + c0) * BM, u = s => (sx + JOINT * .6 + (s - A) / (B - A) * ((full ? BM : BM / 2) - JOINT * 1.2)) / w, v = y => (r * BH + JOINT * .6 + (y - C0) / (D0 - C0) * (BH - JOINT * 1.2)) / h, k0 = (.74 + R() * .46) * (R() < .07 ? .62 : 1), q = [[A, C0], [B, C0], [B, D0], [A, D0]], f = [[A + e, C0 + e, o - t], [B - e, C0 + e, o + t], [B - e, D0 - e, o + t + ti], [A + e, D0 - e, o - t + ti]], k = q.map(([s, y]) => age(s, y) * k0);
    quad(W, f.map(p => W.at(...p)), W.n, f.map(p => [u(p[0]), v(p[1])]), k);
    const al = W.at(1, 0, 0).map((x, i) => x - W.at(0, 0, 0)[i]);
    for (let i = 0; i < 4; i++) { const m = (i + 1) % 4, side = [[0, -1], [1, 0], [0, 1], [-1, 0]][i], n = [0, 1, 2].map(z => W.n[z] * .62 + al[z] * side[0] * .78 + (z === 1 ? side[1] * .78 : 0)); quad(W, [W.at(...q[i], 0), W.at(...q[m], 0), W.at(...f[m]), W.at(...f[i])], n, [[u(q[i][0]), v(q[i][1])], [u(q[m][0]), v(q[m][1])], [u(f[m][0]), v(f[m][1])], [u(f[i][0]), v(f[i][1])]], [k[i] * .62, k[m] * .62, k[m] * 1.12, k[i] * 1.12]); } };
  const NEAR = 10 * BM;
  for (const [i, W] of walls.entries()) { const front = i === 0, end = front ? 2 * OX : NEAR;
    for (let r = 0; r < 44; r++) { const y0 = Y0 + r * BH, y1 = y0 + BH, half = (r + W.ph) % 2; let a = 0; for (let j = 0; a < end - .01; j++) { const b = Math.min(front ? end : 1e9, a + (j === 0 && half ? BM / 2 : BM)), x0 = a - OX, x1 = b - OX;
        if (!front) brick(W, a, b, y0, y1, 0);
        else if (y1 <= HEAD + .02) { if (x1 <= -XO + .02 || x0 >= XO - .02) brick(W, a, b, y0, Math.min(y1, y1), 0); else if (x0 < -XO - .04) brick(W, a, -XO + OX, y0, y1, 0); else if (x1 > XO + .04) brick(W, XO + OX, b, y0, y1, 0); }
        else if (!(x0 > -2.62 && x1 < 2.62 && y0 > 3.5 && y1 < 4.27)) brick(W, a, b, Math.max(y0, HEAD), y1, 0);
        a = b; } } }
  const L = walls[0]; bed(L, 0, OX - XO, Y0, HEAD, 0); bed(L, OX + XO, 2 * OX, Y0, HEAD, 0); bed(L, 0, 2 * OX, HEAD, YT + .03, 0);
  for (const W of walls.slice(1)) { bed(W, 0, NEAR, Y0, YT + .03, 0); bed(W, NEAR, D, Y0, YT + .03, PROUD * .8); }
  const back = { n: [0, 0, -1], at: (a, y, o) => [OX - a, y, -D - o], ph: 0 }, RB = K.PLAN.REAR; bed(back, 0, OX - RB[1] - .06, 0, YT + .03, 0); bed(back, OX - RB[0] + .06, 2 * OX, 0, YT + .03, 0); bed(back, OX - RB[1] - .06, OX - RB[0] + .06, RB[3] + .06, YT + .03, 0);
  // the wall's other faces: the reveals of the front opening, and the parapet's inner side over the roof
  const rev = (n, at) => ({ n, at, ph: 0 });
  for (const s of [-1, 1]) bed(rev([-s, 0, 0], (a, y) => [s * XO, y, -a]), 0, WALL, 0, HEAD, 0);
  bed(rev([0, 0, -1], (a, y) => [a - OX, y, -.2]), .2, 2 * OX - .2, C + .3, YT + .08, 0); bed(rev([0, 0, 1], (a, y) => [a - OX, y, -D + .12]), .2, 2 * OX - .2, C + .3, YT + .08, 0); for (const s of [-1, 1]) bed(rev([-s, 0, 0], (a, y) => [s * (X + .08), y, -a]), .2, D - .12, C + .02, YT + .08, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3)); g.normalizeNormals();
  const m = new THREE.Mesh(g, brickM()); m.name = 'brick walls'; m.castShadow = m.receiveShadow = true; K.group.add(m); return P.length / 9;
}

// a picture of heights (white = high) → a normal map; soft = how far an edge slopes, in pixels
function raised(cv, soft, strength) {
  const w = cv.width, h = cv.height, b = Lt.canvas(w, h), c = b.getContext('2d', { willReadFrequently: true }); c.filter = `blur(${soft}px)`; c.drawImage(cv, 0, 0); const s = c.getImageData(0, 0, w, h).data, o = c.createImageData(w, h), at = (x, y) => s[(Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, k = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4; o.data[i] = (nx * k * .5 + .5) * 255; o.data[i + 1] = (ny * k * .5 + .5) * 255; o.data[i + 2] = (k * .5 + .5) * 255; o.data[i + 3] = 255; }
  c.filter = 'none'; c.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(b); t.anisotropy = 8; return t;
}

function lettering(K, name) {
  const w = 5.25, h = .61, W = 2048, H = Math.round(W * h / w), cv = Lt.canvas(W, H), c = cv.getContext('2d'), m = Lt.canvas(W, H), q = m.getContext('2d'), r = Lt.canvas(W, H), z = r.getContext('2d'), size = H * .78, fit = W * .72;
  c.fillStyle = '#1c4233'; c.fillRect(0, 0, W, H); Lt.mottle(c, 0, 0, W, H, { cell: 90, a: .16, seed: 4 }); for (let i = 0, R = rng(5); i < 260; i++) { c.fillStyle = `rgba(${R() < .5 ? '10,24,18' : '120,150,130'},${.03 + R() * .05})`; c.fillRect(R() * W, R() * H, 40 + R() * 300, 1); }
  c.font = `800 ${size}px 'Grocery Slab'`; const half = Math.min(fit, c.measureText(name).width + name.length * size * .035) / 2, rule = (g, col) => { g.fillStyle = col; for (const s of [-1, 1]) { const x0 = W / 2 + s * (half + W * .035), x1 = W / 2 + s * (half + W * .035 + W * .055); g.fillRect(Math.min(x0, x1), H / 2 - 4, Math.abs(x1 - x0), 8); } };
  const word = (g, o) => Lt.type(g, name, W / 2, H / 2, { font: 'Grocery Slab', weight: 800, size, maxW: fit, sp: size * .035, line: null, ...o });
  c.save(); c.shadowColor = 'rgba(4,10,8,.75)'; c.shadowBlur = 7; c.shadowOffsetX = 5; c.shadowOffsetY = 7; rule(c, '#cda968'); c.restore(); word(c, { fill: [[0, '#f3e2b6'], [.45, '#e3c98f'], [1, '#c39d5e']], sheen: .1, drop: .6, block: { col: '#5a3f1f', n: 4, dx: .006, dy: .008 }, wear: .25 });
  q.fillStyle = '#000'; q.fillRect(0, 0, W, H); word(q, { fill: '#fff', sheen: 0, drop: 0 }); rule(q, '#fff');
  z.fillStyle = 'rgb(0,118,0)'; z.fillRect(0, 0, W, H); word(z, { fill: 'rgb(0,82,150)', sheen: 0, drop: 0 }); rule(z, 'rgb(0,82,150)');   // G = rough, B = metal
  const rm = new THREE.CanvasTexture(r), mat = new THREE.MeshStandardMaterial({ map: Lt.tex(cv), normalMap: raised(m, 3, 5), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, envMapIntensity: 1.1 }), e = K.surfaces.paint('#1c4233', { wear: .2, gloss: .5 });
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, .004), [e, e, e, e, mat, e]); s.name = 'shop sign'; s.position.set(0, 3.88, .064); s.receiveShadow = true; K.group.add(s); K.drawn['shop sign'] = 'gilt letters on the painted board';
}

// ── the awning: a cloth of unit reach from roller to bar, hollow between them and between the seams; a scalloped valance with a bound edge hangs from the bar ──
function awning(K, P) {
  const AY = 3.3, AZ = .09, PY = 1.98, L = 1.3, W = 6.6, n = 23, w = W / n, T = .005, cv = Lt.canvas(2048, 512), c = cv.getContext('2d');
  for (let i = 0; i < n; i++) { const x = i * 2048 / n; c.fillStyle = i % 2 ? '#e9dcc0' : '#1f5b46'; c.fillRect(x, 0, 2048 / n + 1, 512); c.fillStyle = 'rgba(20,20,14,.22)'; c.fillRect(x - 1.5, 0, 3, 512); c.fillStyle = 'rgba(255,250,235,.10)'; c.fillRect(x + 3, 0, 1.5, 512); }
  { const R = rng(9); for (let i = 0; i < 190; i++) { const x = R() * 2048, g = c.createLinearGradient(0, 0, 0, 512), a = .03 + R() * .07, s = R() < .6 ? '60,46,28' : '255,246,222'; g.addColorStop(0, `rgba(${s},${a})`); g.addColorStop(1, `rgba(${s},0)`); c.fillStyle = g; c.save(); if (R() < .5) { c.translate(0, 512); c.scale(1, -1); } c.fillRect(x, 0, 3 + R() * 22, 512); c.restore(); } for (let y = 0; y < 512; y += 2) { c.fillStyle = y % 4 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.03)'; c.fillRect(0, y, 2048, 1); } Lt.mottle(c, 0, 0, 2048, 512, { cell: 120, a: .14, seed: 8 }); }
  const map = Lt.tex(cv), lin = K.surfaces.cotton, cloth = new THREE.MeshStandardMaterial({ map, roughness: .92, envMapIntensity: .6, emissive: '#fff4dc', emissiveMap: map, emissiveIntensity: .05 }); if (lin.normalMap) { cloth.normalMap = lin.normalMap.clone(); cloth.normalMap.repeat.set(W * 3, 5); cloth.normalMap.needsUpdate = true; cloth.normalScale.set(.35, .35); }
  // a sheet with two faces and an edge from a grid of points f(i, j) → [x, y, z]
  const sheetGeo = (ni, nj, f, uv, thick) => { const p = [], u = [], ix = [], id = (i, j, s) => s * (ni + 1) * (nj + 1) + j * (ni + 1) + i; for (const s of [0, 1]) for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const q = f(i, j), o = thick(s); p.push(q[0] + o[0], q[1] + o[1], q[2] + o[2]); u.push(...uv(i, j)); }
    const quad = (a, b, c2, d) => ix.push(a, b, c2, a, c2, d); for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { quad(id(i, j, 0), id(i, j + 1, 0), id(i + 1, j + 1, 0), id(i + 1, j, 0)); quad(id(i, j, 1), id(i + 1, j, 1), id(i + 1, j + 1, 1), id(i, j + 1, 1)); }
    const main = new THREE.BufferGeometry(); main.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); main.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); main.setIndex(ix); main.computeVertexNormals(); const e = [], ring = []; for (let i = 0; i < ni; i++) ring.push([i, nj]); for (let j = nj; j > 0; j--) ring.push([ni, j]); for (let i = ni; i > 0; i--) ring.push([i, 0]); for (let j = 0; j < nj; j++) ring.push([0, j]);
    ring.forEach(([i, j], k) => { const [a, b] = ring[(k + 1) % ring.length]; quadE(e, id(i, j, 0), id(i, j, 1), id(a, b, 1), id(a, b, 0)); }); const ed = new THREE.BufferGeometry(); ed.setAttribute('position', main.attributes.position.clone()); ed.setAttribute('uv', main.attributes.uv.clone()); ed.setIndex(e); const ef = ed.toNonIndexed(); ef.computeVertexNormals(); return G.merge([main, ef]); };
  const quadE = (e, a, b, c2, d) => e.push(a, b, c2, a, c2, d), k = 4, nj = 9;
  const sheet = new THREE.Group(); sheet.name = 'awning cloth'; sheet.position.set(0, AY + .036, AZ); { const g = sheetGeo(n * k, nj, (i, j) => { const x = -W / 2 + i * w / k, v = j / nj, s = (i % k) / k; return [x, -.045 * 4 * v * (1 - v) * (.75 + .25 * Math.sin(x * 2.1)) - .012 * Math.sin(PI * s) * Math.sin(PI * Math.min(1, v * 1.15)) + .004 * Math.sin(x * 9 + v * 5), v]; }, (i, j) => [i / (n * k), 1 - j / nj], s => [0, s ? -T : 0, 0]), m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; sheet.add(m); } K.group.add(sheet);
  const val = new THREE.Group(); val.name = 'awning valance'; { const kk = 8, scal = s => .125 + .062 * Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)), wave = (x, v) => .012 * v * Math.sin(x * 21.8 / w * .1 + 1) + .007 * v * Math.sin(x * 11.3) + .006 * v;
    const f = (i, j) => { const x = -W / 2 + i * w / kk, v = j / 4; return [x, -v * scal((i % kk) / kk), wave(x, v)]; }, g = sheetGeo(n * kk, 4, f, (i, j) => [i / (n * kk), .1 - j * .02], s => [0, 0, s ? -T : 0]), m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; val.add(m);
    const pts = []; for (let i = 0; i <= n * kk; i++) { const q = f(i, 4); pts.push(new THREE.Vector3(q[0], q[1], q[2] - T / 2)); } const cu = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), bind = new THREE.Mesh(new THREE.TubeGeometry(cu, n * kk, .0055, 5), M.matte('#d8c9a6', .9)); bind.castShadow = true; val.add(bind); } K.group.add(val);
  K.moves('awning arms', P.nodes['awning arms'], (g, k1) => { const a = (4 + 72 * k1) * RAD, y = PY + L * Math.cos(a), z = AZ + L * Math.sin(a), dy = y + .024 - (AY + .036), dz = z - AZ + .004, len = Math.max(.03, Math.hypot(dy, dz)); g.rotation.x = a; sheet.rotation.x = -Math.atan2(dy, dz); sheet.scale.set(1, .25 + .75 * k1, len); val.position.set(0, y + .024, z + .022); });
  K.open({ name: 'awning arms', kind: 'turn', at: 'end', motion: 'swing', limits: { deg: [0, 72] }, min: 60, axis: [1, 0, 0], linked: ['awning cloth', 'awning valance'], seal: ['awning cloth', 'awning valance'] });
}

// broad curled leaves round one plant's heart: [x, y, z], how many, how long
function leaves(at, n, len, seed) {
  const R = rng(seed), P = [], N = [], C0 = [], I = [], A = new THREE.Vector3(), B = new THREE.Vector3(), NN = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const a = i * 2.4 + R() * .5, up = .25 + 1.1 * (i / n) + R() * .15, l = len * (.7 + R() * .5) * (1 - .25 * i / n), wd = l * (.26 + R() * .1), base = P.length / 3, t = .55 + .5 * i / n + R() * .25;
    let r = .01, y = 0, an = up; for (let j = 0; j <= 4; j++) { const v = j / 4, hw = wd * Math.sin(PI * Math.min(1, .12 + .88 * v)) ** .8 * (j === 4 ? 0 : 1), cx = at[0] + Math.cos(a) * r, cz = at[2] + Math.sin(a) * r, cy = at[1] + y; for (const s of [-1, 0, 1]) { const li = Math.abs(s) * hw * .35 + .004 * Math.sin(j * 5 + i); P.push(cx - Math.sin(a) * hw * s, cy + li * Math.cos(an), cz + Math.cos(a) * hw * s); NN.set(-Math.cos(a) * Math.sin(an) + Math.sin(a) * s * .35, Math.cos(an), -Math.sin(a) * Math.sin(an) - Math.cos(a) * s * .35).normalize(); N.push(NN.x, NN.y, NN.z); const q = t * (.65 + .45 * v) * (s ? 1 : 1.25); C0.push(.13 * q + .03 * v, .27 * q, .055 * q); }
      r += l / 4 * Math.cos(an); y += l / 4 * Math.sin(an); an -= .33 + R() * .12; }
    for (let j = 0; j < 4; j++) for (const s of [0, 1]) { const q = base + j * 3 + s; I.push(q, q + 1, q + 4, q, q + 4, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.setIndex(I); return g;
}

export async function front(ctx, K, { name = 'GROCERY' } = {}) {
  const S = K.surfaces, frame = S.paint_wood('#17251f', { wear: .3, gloss: .5 }), green = S.paint_wood('#23493b', { wear: .3, gloss: .5 }), gilt = S.brass.clone(); gilt.color = new THREE.Color('#c79c55');
  const soil = M.matte('#2b2118', 1), P = unpack(MESH, { ...S, frame, green, gilt, timber: S.oak, pine: S.pine_raw, soil, slate: S.enamel_black }, K.group);
  bricks(K); lettering(K, name); awning(K, P);
  const { fixed, drawn } = K, swing = d => (g, k) => { g.rotation.y = k * d * RAD; };
  // the wall's inner side beside the windows
  for (const s of [-1, 1]) K.put('front wall lining', S.plaster, K.span(s * (XO + .002), s * X, F, C + .01, -.212, -.2, .002));
  K.moves('front door', P.nodes['front door'], swing(92)); K.moves('rear door', P.nodes['rear door'], swing(100));
  const h = DOOR_W / 2, y1 = F + DOOR_H, RB = K.PLAN.REAR;
  K.open({ name: 'front door', kind: 'hinge', motion: 'swing', limits: { deg: [0, 92] }, axis: [0, 1, 0], outline: [[-h, F, DOOR_Z], [h, F, DOOR_Z], [h, y1, DOOR_Z], [-h, y1, DOOR_Z]], eye: [.15, 1.6, .9], inside: ['linoleum floor', 'gondola', 'gondola goods', 'service counter', 'service counter front', 'tin ceiling', 'wall shelves', 'partition', 'plaster walls', 'stock room door', 'canned goods', 'packets'] });
  K.open({ name: 'rear door', kind: 'hinge', motion: 'swing', limits: { deg: [0, 100] }, axis: [0, 1, 0], outline: [[RB[0], F, -D + .165], [RB[1], F, -D + .165], [RB[1], RB[3], -D + .165], [RB[0], RB[3], -D + .165]], eye: [1.85, 1.6, -D - 1.3], inside: ['stock room floor', 'stock shelves', 'stock cartons', 'partition', 'stock room ceiling', 'plaster walls', 'barrels', 'stock room door', 'crates', 'hand truck', 'stock room frame'] });

  // the A-board near the corner, turned a little to the walker; its rear leaf folds against the front one
  const A = new THREE.Group(), leaf = P.nodes['A-board rear leaf']; A.name = 'A-board stand'; A.add(P.nodes['A-board'], leaf); A.position.set(-2.72, .004, 1.02); A.rotation.y = -.42; K.group.add(A);
  { const w = 512, hh = 860, cv = Lt.canvas(w, hh), c = cv.getContext('2d'), R = rng(3); c.fillStyle = '#20282a'; c.fillRect(0, 0, w, hh); Lt.mottle(c, 0, 0, w, hh, { cell: 120, a: .3, seed: 2 }); c.filter = 'blur(9px)'; for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(215,220,210,${.02 + R() * .05})`; c.lineWidth = 20 + R() * 50; c.beginPath(); c.moveTo(R() * w, R() * hh); c.quadraticCurveTo(R() * w, R() * hh, R() * w, R() * hh); c.stroke(); } c.filter = 'none';
    c.textAlign = 'center'; c.textBaseline = 'middle'; const line = (t, y, s, r = 0) => { c.save(); c.translate(w / 2, y); c.rotate(r); c.font = `${s}px 'Grocery Chalk'`; c.fillStyle = 'rgba(243,240,226,.93)'; c.fillText(t, 0, 0, w * .86); c.lineWidth = 2.5; c.strokeStyle = 'rgba(243,240,226,.75)'; c.strokeText(t, 0, 0, w * .86); c.restore(); }; line('FRESH', 130, 172, -.02); line('EGGS', 300, 172, .015); line('· COFFEE ·', 480, 128, -.01); line('GROCERIES', 640, 128, .012); c.strokeStyle = 'rgba(243,240,226,.8)'; c.lineWidth = 6; c.beginPath(); c.moveTo(90, 745); c.quadraticCurveTo(256, 715, 422, 748); c.stroke();
    c.globalCompositeOperation = 'destination-out'; c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(32,40,42,${R() * .5})`; c.fillRect(R() * w, R() * hh, 1 + R() * 2.5, 1 + R() * 2); }
    const m = new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .85 }), t = 12 * RAD, H = 1.11 / Math.cos(t), bh = H - .27, d = .057 + bh / 2; for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.507, bh, .002), m), z = .018; b.name = 'A-board lettering'; b.rotation.set(-t, 0, 0); b.position.set(0, 1.12 - d * Math.cos(t) - z * Math.sin(t) * 1, d * Math.sin(t) + z * Math.cos(t)); b.position.y = 1.12 - d * Math.cos(t) + z * Math.sin(t); if (s > 0) A.add(b); else { b.rotation.set(t, PI, 0, 'XYZ'); b.position.z *= -1; b.position.y -= 1.12; leaf.add(b); } b.receiveShadow = true; } drawn['A-board lettering'] = 'chalk on slate'; }
  K.moves('A-board rear leaf', leaf, (g, k) => { g.rotation.x = -k * 19 * RAD; }); K.open({ name: 'A-board rear leaf', kind: 'turn', at: 'end', motion: 'swing', limits: { deg: [0, 19] }, min: 15, axis: [Math.cos(A.rotation.y), 0, -Math.sin(A.rotation.y)] });

  // plant crates beside the step, bushes in the stone troughs
  { const src = P.nodes['plant crate'], leafM = M.memo('grocery leaves', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .7 })); src.name = 'plant crates'; src.removeFromParent();
    [[-1.62, .3, .06], [-1.1, .32, -.05], [1.5, .3, -.04]].forEach(([x, z, ry], i) => { const g = i ? src.clone() : src; g.position.set(x, .002, z); g.rotation.y = ry; const p = []; for (const [a, b] of [[-.13, -.06], [.02, .06], [.14, -.05], [-.05, -.08], [-.15, .07]]) p.push(leaves([a, .225, b], 13, .17, i * 31 + a * 900 + 77)); const m = new THREE.Mesh(G.merge(p), leafM); m.name = 'crate plants'; m.castShadow = m.receiveShadow = true; g.add(m); K.group.add(g); }); }
  const FO = await import('../kit/foliage.js'), fo = await FO.build(ctx, { parent: K.group, shrubs: [{ x: -4.26, z: -.55, r: .5, y: .5, seed: 3 }, { x: -4.27, z: -1.4, r: .62, y: .5, seed: 8 }, { x: -4.25, z: -2.3, r: .5, y: .5, seed: 15 }, { x: -4.26, z: -3.0, r: .44, y: .5, seed: 21 }, { x: 3.6, z: .28, r: .22, y: .42, seed: 5 }] }); fo.group.name = 'bushes'; { const m = fo.group.children[0]?.material; if (m) m.color.setRGB(.62, .60, .48); }

  // what stands on the benches behind the glass: tins, packets and jars in rows, a stepped show at the back, crates of fruit
  const { mat: print, cell } = K.goods(), W = K.put, fruitM = c => M.memo('grocery fruit ' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: .42, envMapIntensity: .8 })), Q = rng(23);
  const tin = (x, y, z, i, r = .05, h = .13) => { const a = new THREE.CylinderGeometry(r, r, h - .012, 14, 1, true).rotateY(PI + (Q() - .5) * .7).translate(x, y + h / 2, z); W('window display', print, cell(a, i)); for (const q of [0, 1]) W('window display', S.steel, G.lathe(q ? [[r, h - .008], [r + .0025, h - .002], [r - .004, h], [r - .006, h - .005], [0, h - .005]] : [[r - .004, 0], [r + .0025, .002], [r, .008]], 14).translate(x, y, z)); };
  const box = (x, y, z, i, w, h) => { const g = K.block(w, h, .07, .003), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let k = 0; k < p.count; k++) Math.abs(n.getZ(k)) > .5 ? u.setXY(k, p.getX(k) / w * Math.sign(n.getZ(k)) + .5, p.getY(k) / h + .5) : u.setXY(k, .02, .02); W('window display', print, cell(g.rotateY((Q() - .5) * .12).translate(x, y + h / 2, z), i)); };
  for (const s of [-1, 1]) { const a = s < 0 ? -3.45 : .82, b = s < 0 ? -.82 : 3.45, e = b - .72;
    W('window steps', S.oak, K.span(a + .02, b - .7, .738, .86, -.7, -.5, .004), K.span(a + .02, b - .7, .86, .98, -.7, -.6, .004));
    for (let x = a + .1, i = 8 + s; x < e - .06; i++) { const n = 2 + Math.floor(Q() * 3), w = .11 + Q() * .04, h = .2 + Q() * .08, c = 8 + i * 5 % 8; for (let j = 0; j < n && x < e - .05; j++, x += w + .008) box(x, .98, -.65, c, w, h); x += .035; }
    for (let x = a + .1, i = 3 - s; x < e - .05; i++) { const n = 3 + Math.floor(Q() * 3), c = i * 3 % 8; for (let j = 0; j < n && x < e - .04; j++, x += .108) { tin(x, .86, -.55, c); if (j < n - 1 && Q() < .55) tin(x + .054, .991, -.55, c); } x += .03; }
    for (let x = a + .12, i = 0; x < e - .1; i++) { const c = (i * 3 + 5 + s) % 8; for (let l = 0; l < 3; l++) for (let j = 0; j < 3 - l; j++) tin(x + (j + l * .5) * .106, .738 + l * .131, -.36, c); x += .52; }
    // a slatted box of fruit at the door's side
    const cx = b - .36, cz = -.44, crateM = S.pine_raw; for (const q of [-1, 1]) for (const y of [.745, .835]) W('window crates', crateM, K.span(cx - .25, cx + .25, y, y + .08, cz + q * .17 - .006, cz + q * .17 + .006, .003), K.span(cx + q * .25 - .006, cx + q * .25 + .006, y, y + .08, cz - .165, cz + .165, .003));
    const fm = fruitM(s < 0 ? '#5f7f34' : '#b5622a'); for (let l = 0; l < 2; l++) for (let i = 0; i < 6 - l; i++) for (let j = 0; j < 4 - l; j++) W('window fruit', fm, new THREE.SphereGeometry(.043, 10, 7).scale(1, .92, 1).translate(cx - .2 + (i + l * .5) * .08, .87 + l * .055 + Q() * .008, cz - .122 + (j + l * .5) * .081)); }
  fixed['window crates'] = fixed['window fruit'] = 'goods laid out for show';
  fixed['brick walls'] = 'laid brick'; fixed['window steps'] = 'shelves screwed to the window bench'; fixed['window display'] = 'goods stacked for show'; fixed['front wall lining'] = 'plaster';
}
