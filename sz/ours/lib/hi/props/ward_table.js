// props/ward_table.js (Cons & Coins, on the Segment Zero engine): a government-hospital WARD TABLE: square-tube legs in rubber shoes and a pressed apron in cream hammer paint, welded stretchers and gussets,
// a top of six worn teak boards (tea rings, scratches) in an aluminium edge trim, one shallow steel drawer with a bar handle; in it the score book, a pencil, chalk, a pack of cards, spare carrom coins and a matchbox.
// Shapes: sz/ours/blender/ward_table.py. Facts: sz/ours/models/proof/ward_table/rounds.md. No real brand.
// Units: metres, y = 0 the floor, +Z = the drawer's side. Top .95 x .95, its face at .60 (a .88 m carrom board lies on it).
//   const K = await build(ctx, { scale = 1, open = 0 }) → { group, set, opens, …, dims, anchors, walk, plain }
//   K.set({ drawer: 0..1, open: { 'table drawer': 0..1 } })
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_table_mesh.js';
import { kit, own, painted, measure, clamp } from './ward_kit.js';

export const DIM = { TOP: .60, W: .95, RUN: .30 };

// hammer-finish paint: hundreds of small shallow dents, as a height picture
function hammer() { const t = painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2300; i++) { const x = R() * w, y = R() * h, r = 4 + R() * 9; for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue; const g = c.createRadialGradient(x + dx - r * .2, y + dy - r * .2, 0, x + dx, y + dy, r); g.addColorStop(0, 'rgba(40,40,40,.55)'); g.addColorStop(.75, 'rgba(120,120,120,.15)'); g.addColorStop(1, 'rgba(225,225,225,.0)'); c.fillStyle = g; c.beginPath(); c.arc(x + dx, y + dy, r, 0, 7); c.fill(); } } }, [9, 9]); t.colorSpace = THREE.NoColorSpace; return t; }

// the top seen from above: six boards of the walnut scan in a warm teak tone, rubbed pale in the middle, dark at the edges, with tea rings, scratches and ink
function boards(img) {
  const N = 2048, cv = Lt.canvas(N, N), c = cv.getContext('2d'), R = Lt.rng(91), W = N / 6;
  c.fillStyle = '#808080'; c.fillRect(0, 0, N, N);
  if (img) for (let i = 0; i < 6; i++) { c.save(); c.beginPath(); c.rect(i * W, 0, W + 1, N); c.clip(); const s = N * 1.25, ox = i * W - R() * W * 2, oy = -R() * N * .25; c.drawImage(img, ox, oy, s * .55, s); c.drawImage(img, ox + s * .55, oy, s * .55, s); c.restore(); }
  const d = c.getImageData(0, 0, N, N), a = d.data; let mean = 0; for (let i = 0; i < a.length; i += 64) mean += a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; mean /= a.length / 64;
  const tone = [0, 1, 2, 3, 4, 5].map(() => .86 + R() * .3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, b = Math.min(5, Math.floor(x / W)), l = Math.pow((a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / mean, 1.25) * tone[b]; a[i] = Math.min(255, 138 * l); a[i + 1] = Math.min(255, 84 * l); a[i + 2] = Math.min(255, 46 * l); }
  c.putImageData(d, 0, 0);
  const blot = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col})`); g.addColorStop(1, `rgba(${col.replace(/[^,]+$/, '0')})`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  blot(N / 2, N / 2, N * .46, '232,196,148,.24');
  for (let i = 0; i < 70; i++) blot(R() * N, R() * N, 30 + R() * 150, R() < .5 ? '46,24,10,.16' : '214,170,120,.12');
  for (let i = 0; i < 90; i++) { const side = i % 4, u = R() * N, q = R() * 70; blot(side < 2 ? u : side === 2 ? q : N - q, side < 2 ? (side ? N - q : q) : u, 20 + R() * 70, '30,16,8,.32'); }
  // the joints between the boards
  for (let i = 1; i < 6; i++) { c.fillStyle = 'rgba(28,13,6,.85)'; c.fillRect(i * W - 2.5, 0, 5, N); c.fillStyle = 'rgba(255,214,160,.20)'; c.fillRect(i * W + 2.5, 0, 3, N); }
  // rings left by hot glasses, mostly in the margin that the board leaves free
  for (const [x, z] of [[.412, .455], [-.455, .20], [.20, -.452], [-.18, .10], [.11, -.16]]) { const px = (x + .46) / .92 * N, py = (z + .46) / .92 * N, r = .026 / .92 * N * (.9 + R() * .2); for (let k = 0; k < 3; k++) { c.strokeStyle = `rgba(${k ? '52,24,8' : '236,200,150'},${k ? .30 + R() * .2 : .22})`; c.lineWidth = k ? 3 + R() * 5 : 2; c.beginPath(); c.arc(px + R() * 6, py + R() * 6, r - k * 3, R() * 2, R() * 2 + 4 + R() * 2); c.stroke(); } }
  for (let i = 0; i < 420; i++) { const x = R() * N, y = R() * N, an = R() * 6.3, len = 8 + R() * R() * 190; c.strokeStyle = R() < .6 ? `rgba(240,212,170,${.10 + R() * .28})` : `rgba(32,16,6,${.2 + R() * .3})`; c.lineWidth = .8 + R() * 1.8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + len * .5 * Math.cos(an + .15), y + len * .5 * Math.sin(an + .15), x + len * Math.cos(an), y + len * Math.sin(an)); c.stroke(); }
  for (let i = 0; i < 14; i++) blot(R() * N, R() * N, 3 + R() * 9, '22,22,60,.75');
  const t = Lt.tex(cv); t.anisotropy = 8; return t;
}
// a stencilled mark: broken strokes in white paint
function stencil(text) {
  const cv = Lt.canvas(768, 224), c = cv.getContext('2d'), R = Lt.rng(5); c.clearRect(0, 0, 768, 224); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 132px "Arial Narrow", Arial, sans-serif'; c.fillStyle = 'rgba(236,232,214,.94)'; c.fillText(text, 384, 116, 730);
  c.globalCompositeOperation = 'destination-out'; for (let x = 70; x < 768; x += 96) c.fillRect(x, 0, 6, 224); for (let i = 0; i < 900; i++) { c.globalAlpha = R(); c.beginPath(); c.arc(R() * 768, R() * 224, R() * 3.4, 0, 7); c.fill(); }
  return Lt.tex(cv);
}
const card = (w, h, draw) => painted(w, h, draw);

export async function build(ctx, { scale = 1, open = 0, parent = null } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(); group.name = 'ward table'; const inner = new THREE.Group(); inner.name = 'ward table'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const flat = (c, r = .45) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: .3 });
  const paint = own(S.paint('#d9d2b6', { wear: .62, gloss: .55 }), { bumpMap: hammer(), bumpScale: 1.1 });
  const top = own(S.walnut, { roughness: .40 / .68, envMapIntensity: .8, age: { uAgK: [.45, .4, .7, 1], uAgT: [0, .2, 0, .15] } }, boards(S.walnut.map?.image));
  const mats = { paint, top, trim: own(S.nickel, { color: '#b9b7b0', roughness: .5 }), inside: own(S.pine_raw, { color: '#8b7458' }), rubber: S.rubber, nickel: own(S.nickel, { color: '#cbc7bd', roughness: .34 }), slot: S.slot,
    book: own(S.kraft, { color: '#2f4f7c' }), leaves: own(S.kraft, { color: '#e8dfc6' }), pencil: flat('#b4442c'), wood_in: S.pine_raw, chalk: new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: .95 }),
    coin_w: own(S.pine_raw, { color: '#d9c49a' }), coin_b: own(S.walnut, { color: '#231a16' }), cards: own(S.kraft, { color: '#d8cdb4' }), cards_band: own(S.kraft, { color: '#8c2a22' }), match: own(S.kraft, { color: '#b8892e' }) };
  const P = unpack(MESH, mats, inner), node = P.nodes, drawer = node['table drawer'], home = drawer.position.z;
  // ── paint and print: the stencils on the apron, the labels of the book and the two packets ──
  const decal = (name, map, w, h, at, ry, into, flatUp = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: .12, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 })); if (flatUp) { m.rotation.x = -Math.PI / 2; m.rotation.z = ry; } else m.rotation.y = ry; m.position.set(...at); m.name = name; m.receiveShadow = true; into.add(m); return m; };
  decal('stencil', stencil('WARD 3'), .112, .033, [-.304, .529, .4373], 0, inner);
  decal('stencil', stencil('DIST. HOSPITAL'), .34, .038, [.4373, .529, 0], Math.PI / 2, inner);
  const local = (x, y, z) => [x, y - drawer.position.y, z - home];
  decal('printed label', card(512, 256, (c, w, h) => { c.fillStyle = '#e9e0c6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8c2a22'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#23201c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 92px Georgia, serif'; c.fillText('SCORE', w / 2, 96, 440); c.font = '700 46px Arial, sans-serif'; c.fillText('CARROM · WARD 3', w / 2, 184, 440); }), .078, .040, local(-.092, .5169, .300), 9 * Math.PI / 180, drawer, 1);
  decal('printed label', card(512, 340, (c, w, h) => { c.fillStyle = '#c6952f'; c.fillRect(0, 0, w, h); c.fillStyle = '#7e1d17'; c.fillRect(24, 24, w - 48, h - 48); c.fillStyle = '#f3d58a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 96px Georgia, serif'; c.fillText('SITARA', w / 2, 130, 420); c.font = '700 48px Arial, sans-serif'; c.fillText('SAFETY MATCHES', w / 2, 232, 420); }), .052, .034, local(.110, .5239, .410), -24 * Math.PI / 180, drawer, 1);
  decal('printed label', card(384, 512, (c, w, h) => { c.fillStyle = '#efe6cf'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8c2a22'; c.lineWidth = 14; c.strokeRect(20, 20, w - 40, h - 40); c.fillStyle = '#8c2a22'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 210px Georgia, serif'; c.fillText('♠', w / 2, 210); c.font = '800 54px Arial, sans-serif'; c.fillText('PLAYING CARDS', w / 2, 410, 320); }), .050, .064, local(.108, .5271, .329), -13 * Math.PI / 180, drawer, 1);

  const st = { drawer: open, open: {} }, opens = [];
  const pose = () => { drawer.position.z = home + DIM.RUN * clamp(st.open['table drawer'] ?? st.drawer); };
  const set = (p = {}) => { if (p.drawer != null) { st.drawer = p.drawer; delete st.open['table drawer']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale);
  opens.push({ name: 'table drawer', part: 'table drawer', kind: 'slide', motion: 'slide', source: 'A', limits: { m: [0, DIM.RUN * scale] }, axis: [0, 0, 1], set: k => set({ open: { 'table drawer': k } }),
    outline: [[-.19, .503, .4435], [.19, .503, .4435], [.19, .555, .4435], [-.19, .555, .4435]].map(V), eye: V([0, .80, .98]), inside: ['drawer box', 'pencil', 'chalk', 'card pack', 'spare coins', 'matchbox', 'score book', 'dust board', 'apron', 'runners', 'table top'] });
  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: {}, drawn: { stencil: 'paint on the apron', 'printed label': 'print on the book, the matchbox and the cards' }, plain: 'one thing of the hospital ward: no rooms', dims: measure(group),
    anchors: { top: v(0, DIM.TOP, 0), board: v(0, DIM.TOP, 0), edge: v(0, DIM.TOP, .475), drawer: v(0, .529, .78) },
    walk: { for: 1.6, legs: [{ name: 'the drawer', keys: [[0, 1.45, 1.25, 1.65, 0, .42, 0, 38], [2.5, .45, 1.15, 1.55, 0, .45, .20, 36], [5, -.55, 1.05, 1.45, 0, .46, .35, 34]].map(k => [k[0], ...k.slice(1, 7).map(a => a * scale), k[7]]) }], at: { 'table drawer': 1.6 } } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [1.30, 1.42, 1.55], look: [0, .36, 0], fov: 34, set: { open: { 'table drawer': 0 } } }, { pos: [.30, 1.10, 1.28], look: [0, .50, .56], fov: 30, set: { open: { 'table drawer': 1 } } }, { pos: [-1.02, .80, .98], look: [-.30, .50, .34], fov: 30, set: { open: { 'table drawer': 0 } } }] });
}
