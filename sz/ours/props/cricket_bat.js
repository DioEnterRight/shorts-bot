// props/cricket_bat.js (Cons & Coins, on the Segment Zero engine): a boy's STREET CRICKET BAT: a long cane handle in a ribbed red rubber sleeve (rolled up at its lower end, so the cane and the thread
// that binds it show), sloping shoulders, a flat willow face with the cane's V let into it, the spine's swell low down the back, cloth tape wound round a worn toe, dents and scuffs from the street.
// No brand, no lettering, no stickers. And the ball that goes with it: a tennis ball wound with tape.
// Sized for the cast's child (CRICKET_BATTER, 1.41 m, arm .47 m): .66 m long, so that both fists fit on the handle, the wrists stay straight and the toe reaches the ground in his stance. The blade is
// 1.2 x as wide as a real one of that length and the handle 1.2 x as thick (held props read at 1.3 x at most).
// Units: metres. Frame: origin = the free end of the handle, +Y runs down the handle to the toe, the hitting face looks along +Z, X is the width.
//   build(ctx, { shadow = true }) -> { group, place(b), set(), len, dims, grips, opens, sections, fixed, drawn }     place({ end, dir, face }): what props/cricket_bat_play.js returns as r.bat
//   ball(ctx) -> { group, r }      the taped tennis ball, origin in its middle
// Grip: two fists round the part 'handle' (userData.hold = shaft, axis +Y from the free end to the blade), top hand at DIM.top, bottom hand at DIM.low.
// demo(ctx): ?m=props/cricket_bat (world/showcase.js sheet, then the back, the shoulders, the toe, the ball). Nothing on a bat opens or moves: `fixed` says why.
import * as THREE from 'three';
// handle = from the free end to where the shoulders start · top / low = the two palm centres · sweet = the middle of the hitting zone · all from the free end; w = blade width, r = sleeve radius, ball = its radius
export const DIM = { len: .66, handle: .235, r: .0185, top: .055, low: .142, sweet: .515, w: .118, ball: .041, front: .0175 };
const PI = Math.PI, lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), u = ss(x - i), v = ss(y - j), h = (a, b) => hash(a * 13.1 + b * 71.7 + s); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
const curve = (K, y) => { let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], ss((y - K[i][0]) / (K[i + 1][0] - K[i][0]))); };

// ── the blade as rings along its length ── half width, the face (a slight bow toward the ball), the edge's thickness and the spine's height behind the face
const L = DIM.len, S0 = DIM.handle, HW = DIM.w / 2;
const halfW = y => { const a = lerp(.0165, HW, ss((y - S0 + .004) / .074) ** .8), toe = L - y; return toe < .016 ? a * Math.sqrt(clamp(1 - ((.016 - toe) / .016) ** 2 * .22)) : a; };
const faceZ = y => .0165 + .0045 * ((y - .47) / .2) ** 2, edgeT = y => curve([[S0, .024], [.32, .017], [.52, .022], [L, .015]], y), spineT = y => curve([[S0, .034], [.33, .038], [.53, .056], [.62, .044], [L, .024]], y);
const NF = 26, NE = 4, NB = 18, RING = NF + 2 * NE + NB;   // points across the face, round each edge, over the back
export function ring(y, grow = 0) {
  const w = halfW(y) + grow, f = faceZ(y) + grow, e = edgeT(y) + 2 * grow, s = spineT(y) + 2 * grow, r = Math.min(.005, e / 3), P = [];
  for (let i = 0; i < NF; i++) { const u = -1 + 2 * i / (NF - 1); P.push([u * (w - r), f - .0014 * u * u]); }
  for (let i = 1; i <= NE; i++) { const a = PI / 2 - PI / 2 * i / (NE + 1) * 1.1; P.push([w - r + r * Math.cos(a), f - .0014 - r + r * Math.sin(a)]); }
  for (let i = 0; i < NB; i++) { const u = 1 - 2 * i / (NB - 1); P.push([u * w, f - e - (s - e) * (1 - Math.abs(u) ** 1.35)]); }
  for (let i = NE; i >= 1; i--) { const a = PI / 2 - PI / 2 * i / (NE + 1) * 1.1; P.push([-(w - r + r * Math.cos(a)), f - .0014 - r + r * Math.sin(a)]); }
  return P;
}
function loft(ys, grow, col) {   // rings -> a closed body with a colour per point
  const pos = [], cols = [], idx = [], n = RING, m = ys.length;
  ys.forEach((y, j) => ring(y, typeof grow === 'function' ? grow(y) : grow).forEach(([x, z], i) => { pos.push(x, y, z); cols.push(...col(x, y, i < NF ? 1 : 0, z)); if (j < m - 1) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } }));
  for (const [j, up] of [[0, 1], [m - 1, 0]]) { const c = pos.length / 3, R = ring(ys[j], typeof grow === 'function' ? grow(ys[j]) : grow), b = pos.length / 3; R.forEach(([x, z]) => { pos.push(x, ys[j], z); cols.push(...col(x, ys[j], 0, z)); }); const mz = R.reduce((s, p) => s + p[1], 0) / n; pos.push(0, ys[j], mz); cols.push(...col(0, ys[j], 0, mz));
    for (let i = 0; i < n; i++) { const p = b + i, q = b + (i + 1) % n, o = b + n; idx.push(...(up ? [q, p, o] : [p, q, o])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mixc = (a, b, u) => a.map((x, i) => lerp(x, b[i], clamp(u)));
const WIL = rgb('#e6c590'), WILD = rgb('#c29a5e'), WILL = rgb('#f4dfb4'), DIRT = rgb('#7b5a36'), DENT = rgb('#6d4a2a'), TAPE = rgb('#efe6d0'), TAPED = rgb('#a99a7c'), DUST = rgb('#b08a5c');
// dents and ball marks on the face: [x, y, radius, how dark]
const MARK = [[.012, .53, .017, .7], [-.022, .49, .013, .6], [.03, .465, .011, .5], [-.008, .445, .012, .42], [.02, .575, .013, .55], [-.034, .56, .010, .5], [-.03, .41, .008, .35], [.006, .505, .009, .75]];
const willow = (x, y, face) => { const g = Math.abs(Math.sin((x * 1.02 + .0016 * Math.sin(y * 21)) * PI / .0145)), n = noise(x * 60, y * 14, 3); let c = mixc(WIL, WILD, .55 * (1 - g) ** 5 + .22 * n); c = mixc(c, WILL, .3 * noise(x * 26, y * 9, 8));
  if (face) for (const [mx, my, r, k] of MARK) { const d = Math.hypot(x - mx, (y - my) * .9) / r; if (d < 1) c = mixc(c, mixc(DENT, DIRT, d), k * .8 * (1 - d * d) * (.55 + .45 * noise(x * 210, y * 210, 4))); }
  return mixc(c, DIRT, .5 * clamp((y - .54) / .1) * noise(x * 70, y * 60, 5) + .3 * clamp(1 - (y - S0) / .03)); };

export function build(ctx, { shadow = true } = {}) {
  const group = new THREE.Group(), hand = new THREE.Group(); group.name = 'cricket bat'; hand.name = 'handle'; hand.userData.hold = { kind: 'shaft', axis: [0, 1, 0] }; group.add(hand);
  const std = (o, r) => new THREE.MeshStandardMaterial({ roughness: r, metalness: 0, envMapIntensity: .7, ...o }), add = (geo, mat, name, par = group) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; par.add(m); return m; };
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
  // the handle: a cane core from end to end, the rubber sleeve with its ribs, the roll at its lower end, the binding thread
  const lathe = (P, n = 26) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
  add(lathe([[0, .0012], [.0128, .0012], [.0138, .0024], ...span(.012, .24, 20).map(y => [.0142 + .0016 * ss((y - .2) / .04), y])]), std({ color: '#c99a58' }, .7), 'cane', hand);
  const SE = .194, sleeve = [[.0128, .0006], [.0172, 0], [DIM.r + .0012, .003], [DIM.r + .0014, .009], [DIM.r, .0125]]; for (let y = .014; y < SE - .004; y += .0021) { const k = ((y - .014) / .0105) % 1; sleeve.push([DIM.r - (k < .22 ? .0021 : 0), y]); }
  sleeve.push([DIM.r + .0012, SE - .003], [DIM.r + .0028, SE], [DIM.r + .003, SE + .0035], [DIM.r + .0012, SE + .0065], [.016, SE + .006], [.0145, SE + .003]);
  add(lathe(sleeve, 30), std({ color: '#cf2f2b' }, .62), 'rubber sleeve', hand);
  const bind = []; for (let y = .2045; y < .2335; y += .00075) bind.push([.0163 + .0011 * Math.abs(Math.sin((y - .2045) / .0029 * PI)), y]); add(lathe(bind, 24), std({ color: '#23305e' }, .8), 'binding thread', hand);
  // the blade, and the cane's V let into its face (a real wedge, 7 mm deep, half a millimetre proud)
  const wood = std({ vertexColors: true }, .62); add(loft([...span(S0 - .004, .32, 22), ...span(.324, L - .017, 62), ...span(L - .0155, L, 7)], 0, willow), wood, 'willow blade');
  const V0 = S0 + .004, VL = .088, sh = new THREE.Shape(); sh.moveTo(-.0125, V0); sh.lineTo(.0125, V0); sh.lineTo(.0012, V0 + VL); sh.lineTo(-.0012, V0 + VL); sh.closePath();
  const wedge = (grow, depth, z) => { const s = new THREE.Shape(); s.moveTo(-.0125 - grow, V0); s.lineTo(.0125 + grow, V0); s.lineTo(.0012 + grow, V0 + VL + grow * 2); s.lineTo(-.0012 - grow, V0 + VL + grow * 2); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, steps: 1 }); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + faceZ(p.getY(i)) + z - depth); g.computeVertexNormals(); return g; };
  add(wedge(.0016, .006, .0003), std({ color: '#7a4f22' }, .8), 'splice joint'); add(wedge(0, .007, .0007), std({ color: '#d3a25e' }, .65), 'cane splice');
  // the tape on the toe: three turns that lap over each other, the last one short and frayed; the wood shows under the toe's corner
  const tape = std({ vertexColors: true }, .92), T0 = L - .088, turn = (a, b, g) => add(loft(span(a, b, 9), y => g - .0009 * ss((a + .003 - y) / .003), (x, y) => { const n = noise(x * 90, y * 90, 2), e = clamp(1 - (y - a) / .0035); return mixc(mixc(TAPE, TAPED, .28 * n + .75 * e), DUST, .75 * clamp((y - (L - .05)) / .05) * (.35 + .65 * noise(x * 44, y * 30, 9))); }), tape, 'toe tape');
  turn(T0, T0 + .034, .0014); turn(T0 + .026, T0 + .062, .0021); turn(T0 + .054, L + .0015, .0028);
  const basis = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  const place = b => { Z.copy(b.face).addScaledVector(b.dir, -b.face.dot(b.dir)).normalize(); X.crossVectors(b.dir, Z).normalize(); basis.makeBasis(X, b.dir.clone().normalize(), Z); group.quaternion.setFromRotationMatrix(basis); group.position.copy(b.end); group.updateMatrixWorld(true); return group; };
  const why = 'one solid piece on the real thing: cane handle glued into the willow blade, the sleeve and the tape stretched on';
  return { group, place, set() { return this; }, len: L, dims: { w: DIM.w, h: L, d: .058 }, opens: [], sections: [], drawn: {}, fixed: { handle: why, 'willow blade': why, 'cane splice': why, 'toe tape': why },
    grips: [{ name: 'top hand', part: 'handle', kind: 'shaft', at: [0, DIM.top, 0] }, { name: 'bottom hand', part: 'handle', kind: 'shaft', at: [0, DIM.low, 0] }] };
}

// ── the ball: a tennis ball wound with red tape, the yellow felt showing between the turns ──
export function ball(ctx, { shadow = true } = {}) {
  const group = new THREE.Group(), r = DIM.ball; group.name = 'taped ball'; const add = (g, col, ro) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: ro, envMapIntensity: .8 })); m.castShadow = shadow; m.receiveShadow = true; group.add(m); return m; };
  add(new THREE.SphereGeometry(r * .975, 28, 18), '#d9e24a', .95);
  const band = (w, k) => { const P = []; for (let i = 0; i <= 5; i++) { const a = -w + 2 * w * i / 5; P.push(new THREE.Vector2(r * k * Math.cos(a), r * k * Math.sin(a))); } return new THREE.LatheGeometry(P, 32); };
  [[0, 0, .3, 1], [PI / 2, 0, .3, 1.012], [PI / 2, PI / 3, .28, 1.02], [PI / 2, -PI / 3, .28, 1.028]].forEach(([a, b, w, k]) => { const m = add(band(w, k), '#d8352c', .5); m.rotation.set(a, 0, b); m.material.side = THREE.DoubleSide; });
  return { group, r };
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), B = build(ctx), W = ball(ctx), all = new THREE.Group(); all.add(B.group, W.group); B.group.rotation.z = PI; B.group.position.y = L + .0015; W.group.position.set(.16, W.r, .05); ctx.scene.add(all);   // standing on its toe, the handle up
  const v = (pos, look, fov = 30) => ({ pos, look, fov, state: 'studio' });
  const S = await showcase(ctx, all, { front: 'z', state: 'studio', figure: false, strip: [], views: [v([.5, .4, -1.3], [0, .33, 0], 40), v([.16, .5, .8], [0, .42, 0]), v([.22, .18, .8], [0, .09, 0]), v([.3, .5, 1.6], [.05, .33, 0], 34)] });
  return { ...S, model: B.group, api: B };
}
