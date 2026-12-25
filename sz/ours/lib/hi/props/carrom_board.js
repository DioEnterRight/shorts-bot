// props/carrom_board.js (Cons & Coins, on the Segment Zero engine): a full-size Indian CARROM BOARD, whole: birch ply playing square with the printed lines, circles, arrows and rose, dark rosewood frame with an
// inlaid line and round inside corners, four pockets with cotton nets, battens and feet underneath; 9 white and 9 black coins, the red queen and the striker, every one a part of its own that slides and falls.
// Built to sz/ours/MODEL_STANDARD.md section 0. Shapes: sz/ours/blender/carrom_board.py. The game's hits: lib/carrom_play.js. Facts and what is assumed: sz/ours/models/proof/carrom_board/rounds.md.
// Units: metres, y = 0 is what the board lies on (bed, stool, table), the ply's top at y = .058. +Z = the near player. .88 x .88 x .08 m; the playing square is .74.
//   const K = await build(ctx, { scale = 1, coins = true, parent }) → { group, set, coins, opens, sections, fixed, drawn, grips, dims, anchors, walk, pocketWay }
//   K.set({ coins: { '<name>': { x, z, y = 0, ry = 0, tilt = 0, dir = 0, show = true } } })   names: 'queen', 'white 1'..'white 9', 'black 1'..'black 9', 'striker'; x, z on the board (0 0 = the middle), y over the ply; a pure
//                                                                                  function of its arguments, only the named pieces change. It takes what carrom_play's at(t) gives, as it is:
//   const G = play({ striker: { x: 0, z: BOARD.BASE }, shot }); each frame: K.set({ coins: G.at(t) })
//   K.pocketWay(name, pocket, k)   one coin from where it lies to a pocket (0 left far, 1 right far, 2 left near, 3 right near) and down into its net, k 0..1, without a game round it
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import * as M from '../kit/mat.js';
import { surfaces } from '../lib/aged.js';
import { unpack } from '../lib/meshpack.js';
import { BOARD, POCKETS, start } from '../lib/carrom_play.js';
import * as MESH from './carrom_board_mesh.js';

export const DIM = { W: .88, D: .88, H: .0795, SY: BOARD.SY, PLAY: .74 };
const PI = Math.PI, PX = 4096, SPAN = .77, u = v => (v / SPAN + .5) * PX, l = v => v / SPAN * PX;   // the picture covers +-.385 m

// ── the playing square: pale birch under varnish, the printed game, years of powder and strikers over it ──
function picture(S) {
  const cv = Lt.canvas(PX, PX), c = cv.getContext('2d'), R = Lt.rng(74), scan = S.pine_raw.map.image, BLACK = 'rgba(24,17,14,.93)', RED = '#a01f1c';
  c.fillStyle = '#c79c68'; c.fillRect(0, 0, PX, PX); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = .55; c.save(); c.translate(PX / 2, PX / 2); c.rotate(PI / 2); c.drawImage(scan, -PX / 2, -PX / 2, PX, PX); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 900; i++) { const y = R() * PX, x = R() * PX, w = 200 + R() * 1500; c.strokeStyle = R() < .6 ? `rgba(120,74,34,${.03 + R() * .07})` : `rgba(250,222,172,${.03 + R() * .06})`; c.lineWidth = 1 + R() * 2.6; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + w * .3, y + (R() - .5) * 26, x + w * .7, y + (R() - .5) * 26, x + w, y + (R() - .5) * 18); c.stroke(); }
  Lt.mottle(c, 0, 0, PX, PX, { cell: 420, a: .10, seed: 5 });
  const ring = (x, z, r, w, col) => { c.strokeStyle = col; c.lineWidth = l(w); c.beginPath(); c.arc(u(x), u(z), l(r), 0, 2 * PI); c.stroke(); }, dot = (x, z, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(u(x), u(z), l(r), 0, 2 * PI); c.fill(); }, line = (x0, z0, x1, z1, w) => { c.strokeStyle = BLACK; c.lineWidth = l(w); c.lineCap = 'butt'; c.beginPath(); c.moveTo(u(x0), u(z0)); c.lineTo(u(x1), u(z1)); c.stroke(); };
  // the four pairs of base lines: 47 cm long, the thick one 10.15 cm from the frame, the thin one 3.18 cm further in, a red-filled circle closing each end
  const near = BOARD.HALF - .1015, far = near - .0318, half = .235, mid = (near + far) / 2, rc = .0159;
  for (let k = 0; k < 4; k++) { c.save(); c.translate(PX / 2, PX / 2); c.rotate(k * PI / 2); c.translate(-PX / 2, -PX / 2); const e = half - rc; line(-e, near - .00275, e, near - .00275, .0055); line(-e, far, e, far, .0015); for (const s of [-1, 1]) { dot(s * e, mid, rc, '#c79c68'); ring(s * e, mid, rc - .0006, .0013, BLACK); dot(s * e, mid, .0127, RED); }
    // the arrow on the diagonal: 26.7 cm, 5 cm short of the pocket, heads at the pocket's end, a three-quarter ring with small heads at the other
    c.translate(PX / 2, PX / 2); c.rotate(PI / 4); const a1 = Math.SQRT2 * BOARD.PC - BOARD.POCKET - .05, a0 = a1 - .267, X = v => l(v); c.strokeStyle = c.fillStyle = BLACK; c.lineWidth = X(.0015); c.beginPath(); c.moveTo(X(a0), 0); c.lineTo(X(a1), 0); c.stroke();
    const head = (x, y, a, s) => { c.save(); c.translate(X(x), X(y)); c.rotate(a); c.beginPath(); c.moveTo(X(s), 0); c.quadraticCurveTo(X(-s * .2), X(s * .22), X(-s), X(s * .52)); c.quadraticCurveTo(X(-s * .5), 0, X(-s), X(-s * .52)); c.quadraticCurveTo(X(-s * .2), X(-s * .22), X(s), 0); c.fill(); c.restore(); };
    head(a1, 0, 0, .0085); head(a1 - .013, 0, 0, .0065); const ro = .03175, cx = a0 + .052; c.beginPath(); c.arc(X(cx), 0, X(ro), .42, 2 * PI - .42); c.stroke(); for (const s of [-1, 1]) head(cx + ro * Math.cos(.42), s * ro * Math.sin(.42), -s * (PI / 2 - .42) + PI * 0, .0055); c.restore(); }
  // the middle: a 17 cm circle, a rose of eight petals in red and black, the queen's red circle
  ring(0, 0, .085, .0022, BLACK); ring(0, 0, .0815, .0008, RED); c.save(); c.translate(PX / 2, PX / 2);
  for (let k = 0; k < 8; k++) { c.save(); c.rotate(k * PI / 4); for (const [r, w, col, fill] of [[.079, .0150, BLACK, 0], [.0725, .0098, k % 2 ? '#2b1c16' : RED, 1]]) { c.beginPath(); c.moveTo(0, -l(.0185)); c.bezierCurveTo(l(w), -l(r * .45), l(w * .95), -l(r * .72), 0, -l(r)); c.bezierCurveTo(-l(w * .95), -l(r * .72), -l(w), -l(r * .45), 0, -l(.0185)); if (fill) { c.globalAlpha = .88; c.fillStyle = col; c.fill(); c.globalAlpha = 1; } else { c.strokeStyle = col; c.lineWidth = l(.0011); c.stroke(); } } c.fillStyle = '#c79c68'; c.beginPath(); c.arc(0, -l(.050), l(.0028), 0, 7); c.fill(); c.rotate(PI / 8); c.fillStyle = BLACK; c.beginPath(); c.arc(0, -l(.066), l(.0024), 0, 7); c.fill(); c.restore(); }
  c.restore(); ring(0, 0, .0178, .0010, BLACK); dot(0, 0, .0159, RED); ring(0, 0, .0159, .0009, BLACK);
  // wear: the print is rubbed thin where strikers leave the base line and round the middle; long fine scratches; dark finger grease at the near edges
  for (let i = 0; i < 520; i++) { const a = R() * 2 * PI, x = (R() - .5) * .7, z = (R() - .5) * .7, L = .02 + R() * R() * .22, b = (R() - .5) * .5; c.strokeStyle = R() < .7 ? `rgba(255,240,208,${.05 + R() * .13})` : `rgba(74,44,22,${.05 + R() * .10})`; c.lineWidth = .8 + R() * 1.6; c.beginPath(); c.moveTo(u(x), u(z)); c.quadraticCurveTo(u(x + L * .5 * Math.cos(a) + b * .02), u(z + L * .5 * Math.sin(a)), u(x + L * Math.cos(a)), u(z + L * Math.sin(a))); c.stroke(); }
  for (let k = 0; k < 4; k++) { c.save(); c.translate(PX / 2, PX / 2); c.rotate(k * PI / 2); const g = c.createLinearGradient(0, l(.37), 0, l(.30)); g.addColorStop(0, 'rgba(70,40,18,.34)'); g.addColorStop(.35, 'rgba(82,48,22,.12)'); g.addColorStop(1, 'rgba(82,48,22,0)'); c.fillStyle = g; c.fillRect(-PX / 2, l(.29), PX, l(.10)); c.restore(); }
  // powder: a thin veil swept by coins, thicker by the frame and in the middle
  const q = Lt.canvas(1024, 1024), p = q.getContext('2d'), I = p.createImageData(1024, 1024); for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) { const x = i / 1024, y = j / 1024, r = Math.hypot(x - .5, y - .5) * 2, n = M.vnoise(x * 7 + 3, y * 7 + 9) * .6 + M.vnoise(x * 23 + 1, y * 19 + 5) * .3 + M.vnoise(x * 90, y * 84) * .1, e = Math.max(Math.abs(x - .5), Math.abs(y - .5)) * 2, k = Math.max(0, n - .40) * (1.15 - .55 * r + .9 * Math.max(0, e - .86) / .1) * 1.05, o = (j * 1024 + i) * 4; I.data[o] = 250; I.data[o + 1] = 247; I.data[o + 2] = 240; I.data[o + 3] = Math.min(150, 255 * k * .85); } p.putImageData(I, 0, 0);
  p.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46; i++) { const x = R() * 1024, y = R() * 1024, a = R() * 6.3, L = 120 + R() * 420; p.strokeStyle = `rgba(0,0,0,${.35 + R() * .4})`; p.lineWidth = 14 + R() * 24; p.lineCap = 'round'; p.beginPath(); p.moveTo(x, y); p.lineTo(x + L * Math.cos(a), y + L * Math.sin(a)); p.stroke(); }
  c.drawImage(q, 0, 0, PX, PX);
  // roughness: varnish .3, powder and scratches dull it (green channel)
  const rv = Lt.canvas(1024, 1024), g = rv.getContext('2d'); g.fillStyle = 'rgb(0,86,0)'; g.fillRect(0, 0, 1024, 1024); g.globalAlpha = 1; const pw = p.getImageData(0, 0, 1024, 1024), G = g.getImageData(0, 0, 1024, 1024); for (let i = 0; i < pw.data.length; i += 4) { const n = M.vnoise((i / 4 % 1024) / 9, Math.floor(i / 4096) / 9); G.data[i + 1] = Math.min(235, 70 + 34 * n + pw.data[i + 3] * 1.15); G.data[i + 3] = 255; } g.putImageData(G, 0, 0);
  const map = Lt.tex(cv); map.anisotropy = 16; return { map, rough: new THREE.CanvasTexture(rv) };
}
// the striker's face: cream acrylic, two coloured rings and a small star
function strikerFace() { const n = 1024, cv = Lt.canvas(n, n), c = cv.getContext('2d'), h = n / 2, r = v => v / .0206 * h; c.fillStyle = '#efe6d0'; c.fillRect(0, 0, n, n); const ring = (a, w, col) => { c.strokeStyle = col; c.lineWidth = r(w); c.beginPath(); c.arc(h, h, r(a), 0, 7); c.stroke(); }; ring(.0150, .0013, '#1e5b8c'); ring(.0131, .0006, '#b32a24'); ring(.0062, .0007, '#b32a24'); c.fillStyle = '#1e5b8c'; for (let k = 0; k < 8; k++) { c.save(); c.translate(h, h); c.rotate(k * PI / 4); c.beginPath(); c.moveTo(0, -r(.0117)); c.lineTo(r(.0014), -r(.0072)); c.lineTo(-r(.0014), -r(.0072)); c.fill(); c.restore(); } Lt.star(c, h, h, r(.0046)); c.fillStyle = '#b32a24'; c.fill(); const R = Lt.rng(8); for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(110,92,66,${.06 + R() * .12})`; c.lineWidth = 1; const x = R() * n, y = R() * n, a = R() * 6.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 160 * Math.cos(a), y + 160 * Math.sin(a)); c.stroke(); } const t = Lt.tex(cv); t.anisotropy = 8; return t; }

const KITS = new WeakMap();
// surfaces and pictures, once per page
export function look(ctx) { if (!KITS.has(ctx)) KITS.set(ctx, (async () => { await Lt.ready(); const S = await surfaces(ctx), P = picture(S), tint = (m, r, g, b, more = {}) => { const c = m.clone(); c.color.multiply(new THREE.Color(r, g, b)); return Object.assign(c, more); }, phys = o => new THREE.MeshPhysicalMaterial({ metalness: 0, envMapIntensity: .9, ...o });
  const grain = S.oak.normalMap.clone(); grain.repeat.set(1.1, 1.1); grain.needsUpdate = true;
  return { ply: phys({ map: P.map, roughnessMap: P.rough, roughness: 1, normalMap: grain, normalScale: new THREE.Vector2(.10, .10), clearcoat: .35, clearcoatRoughness: .28 }), rosewood: tint(S.walnut, 1.25, .66, .55, { roughness: S.walnut.roughness * .62, normalScale: S.walnut.normalScale.clone().multiplyScalar(.28) }), inlay: S.brass, brass: S.brass, slot: S.slot, pine: S.pine_raw, rubber: S.rubber, hoop: S.galvanized, cord: tint(S.cotton, 1.05, 1, .9),
    white: S.paint_wood('#e4c187', { wear: .25, gloss: .75 }), black: S.paint_wood('#211b18', { wear: .45, gloss: .75 }), queen: S.paint_wood('#a51d1d', { wear: .35, gloss: .8 }), striker: phys({ map: strikerFace(), roughness: .22, clearcoat: .8, clearcoatRoughness: .08 }), coin: S.oak }; })()); return KITS.get(ctx); }
// one coin or the striker, round its own middle: 'white' | 'black' | 'queen' | 'striker'
export async function piece(ctx, kind) { const L = await look(ctx), P = unpack(MESH, L, new THREE.Group()), g = new THREE.Group(), src = P.nodes[kind === 'striker' ? 'proto striker' : 'proto coin'].children[0], m = new THREE.Mesh(src.geometry, L[kind]); m.castShadow = m.receiveShadow = true; m.name = kind === 'striker' ? 'striker' : `${kind} coin`; g.name = m.name; g.add(m); return g; }

export async function build(ctx, { scale = 1, coins = true, parent = null } = {}) {
  const L = await look(ctx), group = new THREE.Group(), inner = new THREE.Group(); group.name = 'carrom board'; inner.name = 'carrom board'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const P = unpack(MESH, L, inner), net = P.nodes['proto net'], coin = P.nodes['proto coin'].children[0], strik = P.nodes['proto striker'].children[0]; for (const n of ['proto net', 'proto coin', 'proto striker']) P.nodes[n].removeFromParent();
  POCKETS.forEach(([x, z], i) => { const n = net.clone(true); n.name = `pocket net ${i + 1}`; n.position.set(x, 0, z); n.rotation.y = i * 1.3; n.traverse(m => { if (m.isMesh) m.name = 'pocket net'; }); inner.add(n); });
  // the pieces: each a group at its middle
  const smooth = k => k * k * (3 - 2 * k), men = {}, C = { ...start(), striker: { x: 0, z: BOARD.BASE } }, st = {}, YC = DIM.SY + .0040, YS = DIM.SY + .0045, ax = new THREE.Vector3();
  const place = (name, p) => { const g = men[name]; if (!g) return; const s = st[name] = { ...st[name], ...p }; g.visible = s.show !== false; g.position.set(s.x, (name === 'striker' ? YS : YC) + (s.y || 0), s.z); g.rotation.set(0, 0, 0); if (s.tilt) g.quaternion.setFromAxisAngle(ax.set(Math.cos(s.dir || 0), 0, -Math.sin(s.dir || 0)), s.tilt); g.rotateY(-(s.ry || 0)); };
  if (coins) for (const [name, p] of Object.entries(C)) { const kind = name.split(' ')[0], g = new THREE.Group(), m = new THREE.Mesh(name === 'striker' ? strik.geometry : coin.geometry, L[kind]); g.name = name; m.name = name; m.castShadow = m.receiveShadow = true; g.add(m); inner.add(g); men[name] = g; place(name, { ...p, y: 0, ry: Object.keys(men).length * 1.7 % 6.28, tilt: 0, dir: 0 }); }
  const home = Object.fromEntries(Object.entries(st).map(([n, p]) => [n, { ...p }]));
  const set = (q = {}) => { for (const [n, p] of Object.entries(q.coins || {})) place(n, { y: 0, tilt: 0, dir: 0, ...p }); if (q.open) for (const [n, k] of Object.entries(q.open)) if (home[n]) { const h = home[n], w = way[n]; if (w[2]) { const e = smooth(Math.max(0, Math.min(1, (k - .15) / .7))); place(n, { ...h, x: h.x + w[0] * e, y: w[2] * (smooth(Math.min(1, k / .25)) - smooth(Math.max(0, (k - .75) / .25))), z: h.z + w[1] * e }); } else place(n, { ...h, x: h.x + w[0] * k, z: h.z + w[1] * k }); } return api; };
  // what the checks and a hand see: the outer twelve slide .1 m straight outwards from the opening flower, the seven inside it are lifted over them and set down on the board again (the queen farthest), the striker goes along its base line
  const way = Object.fromEntries(Object.entries(home).map(([n, p]) => { const d = Math.hypot(p.x, p.z); return [n, n === 'striker' ? [.18, 0, 0] : d < .01 ? [.215 * Math.cos(.26), .215 * Math.sin(.26), .03] : d < .04 ? [p.x / d * .085, p.z / d * .085, .03] : [p.x / d * .1, p.z / d * .1, 0]]; }));
  const pocketWay = (name, pocket, k) => { const h = home[name], [px, pz] = POCKETS[pocket], a = Math.min(1, k / .75), e = 1 - (1 - a) ** 2, b = Math.max(0, (k - .75) / .25), dx = px - h.x, dz = pz - h.z; return set({ coins: { [name]: { x: h.x + dx * e, z: h.z + dz * e, y: -.0455 * b * b, tilt: Math.sin(b * PI) * .5 + .12 * smooth(b), dir: Math.atan2(dx, dz), ry: h.ry + e * 1.4 } } }); };
  const opens = Object.keys(men).map(n => { const [x, z, y] = way[n], d = Math.hypot(x, z); return { name: n, part: n, kind: 'push', motion: y ? 'lifted over' : 'slide', limits: { m: [0, d * scale] }, source: 'the Laws of Carrom: the pieces slide on the powdered board', axis: [x / d, 0, z / d], set: k => set({ open: { [n]: k } }) }; });
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale), corner = i => v(POCKETS[i][0], DIM.SY, POCKETS[i][1]);
  const api = { group, set, coins: men, home, pocketWay, opens, sections: [], plain: 'one thing: a game board, no rooms; its pieces slide', grips: [], state: st,
    fixed: { 'board frame': 'glued and screwed to the ply', battens: 'screwed on underneath' }, drawn: { 'frame inlay': 'a brass line let in flush with the wood', 'frame screws': 'the cut across a screw head' },
    dims: { W: DIM.W * scale, D: DIM.D * scale, H: DIM.H * scale, surface: DIM.SY * scale, play: DIM.PLAY * scale }, anchors: { middle: v(0, DIM.SY, 0), near: v(0, DIM.SY, BOARD.BASE), far: v(0, DIM.SY, -BOARD.BASE), left: v(-BOARD.BASE, DIM.SY, 0), right: v(BOARD.BASE, DIM.SY, 0), pockets: [0, 1, 2, 3].map(corner) },
    walk: { for: .8, legs: WALK.legs.map(q => ({ ...q, keys: q.keys.map(k => [k[0], ...k.slice(1, 7).map(a => a * scale), k[7]]) })), at: Object.fromEntries(Object.keys(men).map((n, i) => [n, 1 + i * .62])) } };
  return api;
}
export const WALK = { legs: [{ name: 'over the board', keys: [[0, -.30, .62, .62, 0, .06, .05, 34], [4, .10, .60, .56, 0, .06, 0, 32], [8, .34, .52, .40, 0, .06, 0, 32], [11, .20, .50, .46, 0, .06, 0, 32], [13.2, .05, .50, .62, .06, .06, .20, 36], [14.5, .05, .46, .66, .10, .06, .24, 36]] }] };

// ?m=props/carrom_board: the opening flower on a floor, close over a pocket after a shot, low along the board, the frame's corner
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), { play } = await import('../lib/carrom_play.js'), K = await build(ctx, { parent: ctx.scene }), G = play({ striker: { x: 0, z: BOARD.BASE }, shot: { angle: .02, speed: 4 } }), O = { ...start(), striker: { x: .03, z: BOARD.BASE } };
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [-.52, .86, 1.02], look: [0, .03, .02], fov: 40, set: { coins: O } }, { pos: [.16, .30, .62], look: [-.02, .055, .02], fov: 34, set: { coins: O } },
    { pos: [-.02, .30, .76], look: [-.20, .05, .26], fov: 38, set: { coins: G.end } }, { pos: [.62, .22, .62], look: [.33, .05, .33], fov: 34, set: { coins: G.end } }] });
}
