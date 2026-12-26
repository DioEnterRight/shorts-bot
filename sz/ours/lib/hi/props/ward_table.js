// props/ward_table.js (Cons & Coins, on the Segment Zero engine): a government-hospital WARD TABLE: square-tube legs in rubber shoes and a pressed apron in cream hammer paint, welded stretchers and gussets,
// a top of seven worn teak boards (tea rings, scratches) in an aluminium edge trim, one shallow steel drawer with a bar handle; in it the score book, a pencil, chalk, a pack of cards, spare carrom coins, a matchbox, a chalk box, a wax tin, an ink bottle and a spare pocket net.
// Shapes: sz/ours/blender/ward_table.py. Facts: sz/ours/models/proof/ward_table/rounds.md. No real brand.
// Units: metres, y = 0 the floor, +Z = the drawer's side. Top 1.02 wide (x), 1.10 deep (z), its face at .742. The .88 m carrom board stands toward the back (anchors.board), so .2 m stays
// free in front for tea, the tin and a hand (anchors.front).
//   const K = await build(ctx, { scale = 1, open = 0 }) → { group, set, opens, …, dims, anchors, walk, plain }
//   K.set({ drawer: 0..1, open: { 'table drawer': 0..1 } })
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_table_mesh.js';
import { kit, own, painted, measure, clamp } from './ward_kit.js';

export const DIM = { TOP: .742, W: 1.02, D: 1.10, RUN: .30 };
// the same places as in ward_table.py
const HX = DIM.W / 2, HZ = DIM.D / 2, LX = HX - .051, XA = HX - .043, ZA = HZ - .043, AT = DIM.TOP - .034, AH = .090, AB = AT - AH, AC = AT - AH / 2, IX = HX - .015, IZ = HZ - .015, F = AB + .0146;

// hammer-finish paint: hundreds of small shallow dents, as a height picture
function hammer() { const t = painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2300; i++) { const x = R() * w, y = R() * h, r = 4 + R() * 9; for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue; const g = c.createRadialGradient(x + dx - r * .2, y + dy - r * .2, 0, x + dx, y + dy, r); g.addColorStop(0, 'rgba(40,40,40,.55)'); g.addColorStop(.75, 'rgba(120,120,120,.15)'); g.addColorStop(1, 'rgba(225,225,225,.0)'); c.fillStyle = g; c.beginPath(); c.arc(x + dx, y + dy, r, 0, 7); c.fill(); } } }, [9, 9]); t.colorSpace = THREE.NoColorSpace; return t; }

// the top seen from above: seven boards of the walnut scan, running across, in a warm teak tone: rubbed pale in the middle, dark at the edges, with tea rings, scratches and ink
function boards(img) {
  const NW = 1900, NH = 2048, cv = Lt.canvas(NW, NH), c = cv.getContext('2d'), R = Lt.rng(91), H = NH / 7;
  c.fillStyle = '#808080'; c.fillRect(0, 0, NW, NH);
  if (img) for (let i = 0; i < 7; i++) { c.save(); c.beginPath(); c.rect(0, i * H, NW, H + 1); c.clip(); c.translate(0, i * H); c.rotate(-Math.PI / 2); const s = NW * 1.25, ox = -R() * H, oy = -R() * NW * .2; c.drawImage(img, ox - H, oy, s * .55, s); c.drawImage(img, ox - H + s * .55, oy, s * .55, s); c.restore(); }   // the scan's grain runs up its picture: turned a quarter
  const d = c.getImageData(0, 0, NW, NH), a = d.data; let mean = 0; for (let i = 0; i < a.length; i += 64) mean += a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; mean /= a.length / 64;
  const tone = [0, 1, 2, 3, 4, 5, 6].map(() => .86 + R() * .3);
  for (let y = 0; y < NH; y++) { const k = tone[Math.min(6, Math.floor(y / H))]; for (let x = 0; x < NW; x++) { const i = (y * NW + x) * 4, l = Math.pow((a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / mean, 1.25) * k; a[i] = Math.min(255, 116 * l); a[i + 1] = Math.min(255, 80 * l); a[i + 2] = Math.min(255, 55 * l); } }
  c.putImageData(d, 0, 0);
  const blot = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col})`); g.addColorStop(1, `rgba(${col.replace(/[^,]+$/, '0')})`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  blot(NW / 2, NH * .45, NW * .48, '232,196,148,.24'); blot(NW / 2, NH * .9, NW * .25, '232,196,148,.22');
  for (let i = 0; i < 70; i++) blot(R() * NW, R() * NH, 30 + R() * 150, R() < .5 ? '46,24,10,.16' : '214,170,120,.12');
  for (let i = 0; i < 90; i++) { const side = i % 4, u = R(), q = R() * 70; blot(side < 2 ? u * NW : side === 2 ? q : NW - q, side < 2 ? (side ? NH - q : q) : u * NH, 20 + R() * 70, '30,16,8,.32'); }
  // the joints between the boards
  for (let i = 1; i < 7; i++) { c.fillStyle = 'rgba(28,13,6,.85)'; c.fillRect(0, i * H - 2.5, NW, 5); c.fillStyle = 'rgba(255,214,160,.20)'; c.fillRect(0, i * H + 2.5, NW, 3); }
  // rings left by hot glasses, mostly on the free strip in front and in the margins that the carrom board leaves: a broken brown band of uneven strength, open on one side, a little pale heat mark outside it
  for (const [x, z, size, k, from, span] of [[.36, .46, .031, 1.0, .4, 4.4], [-.29, .41, .022, .68, 2.2, 2.9], [-.46, -.12, .027, .82, 4.4, 5.0], [.23, -.29, .034, .55, 1.0, 3.6], [.02, .19, .024, .90, 5.1, 2.6]]) { const px = (x + IX) / (2 * IX) * NW, py = (z + IZ) / (2 * IZ) * NH, r = size / (2 * IX) * NW, ph = R() * 6.3;   // far apart, no two alike: size, strength, how much of it is left
    for (let s = 0; s < 40; s++) { const a0 = from + span * s / 40, a1 = from + span * (s + 1.04) / 40, e = Math.sin(Math.PI * (s + .5) / 40) ** .25 * (.82 + .18 * Math.sin(ph + s * .42));
      for (const [q, wide, col, al] of [[.86, 22, '70,34,12', .30], [1.0, 11, '40,16,4', .82], [1.13, 6, '250,226,192', .26]]) { c.strokeStyle = `rgba(${col},${al * k * e})`; c.lineWidth = wide * (.65 + .5 * Math.sin(ph * 3 + s * .3) ** 2); c.beginPath(); c.arc(px, py, r * q + 2.6 * Math.sin(ph * 2 + s * .27), a0, a1); c.stroke(); } }
    for (let i = 0; i < 5; i++) blot(px + (R() - .5) * r * 2.6, py + (R() - .5) * r * 2.6, 4 + R() * 9, `46,20,6,${.3 * k}`); }
  // scratches: short and straight, most of them along the grain
  for (let i = 0; i < 430; i++) { const x = R() * NW, y = R() * NH, an = R() < .72 ? (R() - .5) * .45 : R() * 6.3, len = 8 + R() * R() * 130; c.strokeStyle = R() < .5 ? `rgba(240,214,176,${.12 + R() * .22})` : `rgba(30,14,5,${.24 + R() * .34})`; c.lineWidth = .9 + R() * 1.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + len * Math.cos(an), y + len * Math.sin(an)); c.stroke(); }
  for (let i = 0; i < 14; i++) blot(R() * NW, R() * NH, 3 + R() * 9, '22,22,60,.75');
  const t = Lt.tex(cv); t.anisotropy = 8; return t;
}
// a stencilled mark: broken strokes in white paint
function stencil(text) {
  const cv = Lt.canvas(768, 224), c = cv.getContext('2d'), R = Lt.rng(5); c.clearRect(0, 0, 768, 224); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 132px "Arial Narrow", Arial, sans-serif'; c.fillStyle = 'rgba(142,34,22,.92)'; c.fillText(text, 384, 116, 730);
  c.globalCompositeOperation = 'destination-out'; for (let x = 70; x < 768; x += 96) c.fillRect(x, 0, 6, 224); for (let i = 0; i < 900; i++) { c.globalAlpha = R(); c.beginPath(); c.arc(R() * 768, R() * 224, R() * 3.4, 0, 7); c.fill(); }
  return Lt.tex(cv);
}
const card = (w, h, draw) => painted(w, h, draw);

export async function build(ctx, { scale = 1, open = 0, parent = null } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(); group.name = 'ward table'; const inner = new THREE.Group(); inner.name = 'ward table'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const flat = (c, r = .45) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: .3 });
  const paint = own(S.paint('#d9d2b6', { wear: .3, gloss: .55 }), { bumpMap: hammer(), bumpScale: 1.1, age: { uAgK: [.34, .34, .75, 1] } });
  const top = own(S.walnut, { roughness: .40 / .68, envMapIntensity: .8, age: { uAgK: [.45, .4, .7, 1], uAgT: [0, .2, 0, .15] } }, boards(S.walnut.map?.image));
  const mats = { paint, top, trim: own(S.nickel, { color: '#b9b7b0', roughness: .5 }), inside: own(S.pine_raw, { color: '#8b7458' }), rubber: S.rubber, nickel: own(S.nickel, { color: '#cbc7bd', roughness: .34 }), slot: S.slot,
    book: own(S.kraft, { color: '#2f4f7c' }), tin: S.paint('#27557f', { wear: .4, gloss: .7 }), ink: new THREE.MeshPhysicalMaterial({ color: '#101a3a', roughness: .08, clearcoat: 1 }), leaves: own(S.kraft, { color: '#e8dfc6' }), pencil: flat('#b4442c'), wood_in: S.pine_raw, chalk: new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: .95 }),
    coin_w: flat('#cfb078', .34), coin_b: flat('#1c1411', .30), cards: own(S.kraft, { color: '#d8cdb4' }), cards_band: own(S.kraft, { color: '#8c2a22' }), match: own(S.kraft, { color: '#b8892e' }) };
  const P = unpack(MESH, mats, inner), node = P.nodes, drawer = node['table drawer'], home = drawer.position.z; drawer.userData.szFixed = true;   /* it hangs in its runners: no loose thing (tools/stagecheck.mjs) */
  // ── paint and print: the stencils on the apron, the labels of the book and the two packets ──
  const decal = (name, map, w, h, at, ry, into, flatUp = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: .12, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 })); if (flatUp) { m.rotation.x = -Math.PI / 2; m.rotation.z = ry; } else m.rotation.y = ry; m.position.set(...at); m.name = name; m.receiveShadow = true; into.add(m); return m; };
  decal('stencil', stencil('WARD 3'), .150, .044, [-(.200 + LX - .016) / 2, AC, ZA + .0053], 0, inner);
  decal('stencil', stencil('DIST. HOSPITAL'), .40, .046, [XA + .0053, AC, 0], Math.PI / 2, inner);
  const local = (x, y, z) => [x, y - drawer.position.y, z - home];
  decal('printed label', card(512, 256, (c, w, h) => { c.fillStyle = '#e9e0c6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8c2a22'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#23201c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 92px Georgia, serif'; c.fillText('SCORE', w / 2, 96, 440); c.font = '700 46px Arial, sans-serif'; c.fillText('CARROM · WARD 3', w / 2, 184, 440); }), .078, .040, local(-.106, F + .0103, ZA - .168), 9 * Math.PI / 180, drawer, 1);
  decal('printed label', card(512, 340, (c, w, h) => { c.fillStyle = '#c6952f'; c.fillRect(0, 0, w, h); c.fillStyle = '#7e1d17'; c.fillRect(24, 24, w - 48, h - 48); c.fillStyle = '#f3d58a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 96px Georgia, serif'; c.fillText('SITARA', w / 2, 130, 420); c.font = '700 48px Arial, sans-serif'; c.fillText('SAFETY MATCHES', w / 2, 232, 420); }), .052, .034, local(.150, F + .0173, ZA - .040), -24 * Math.PI / 180, drawer, 1);
  decal('printed label', card(384, 512, (c, w, h) => { c.fillStyle = '#efe6cf'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8c2a22'; c.lineWidth = 14; c.strokeRect(20, 20, w - 40, h - 40); c.fillStyle = '#8c2a22'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 210px Georgia, serif'; c.fillText('♠', w / 2, 210); c.font = '800 54px Arial, sans-serif'; c.fillText('PLAYING CARDS', w / 2, 410, 320); }), .050, .064, local(.116, F + .0205, ZA - .112), -13 * Math.PI / 180, drawer, 1);

  const st = { drawer: open, open: {} }, opens = [];
  const pose = () => { drawer.position.z = home + DIM.RUN * clamp(st.open['table drawer'] ?? st.drawer); };
  const set = (p = {}) => { if (p.drawer != null) { st.drawer = p.drawer; delete st.open['table drawer']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale);
  opens.push({ name: 'table drawer', part: 'table drawer', kind: 'slide', motion: 'slide', source: 'A', limits: { m: [0, DIM.RUN * scale] }, axis: [0, 0, 1], set: k => set({ open: { 'table drawer': k } }),
    outline: [[-.19, AB + .011, ZA + .0115], [.19, AB + .011, ZA + .0115], [.19, AT - .010, ZA + .0115], [-.19, AT - .010, ZA + .0115]].map(V), eye: V([0, AT + .09, ZA + .55]), inside: ['drawer box', 'pencil', 'chalk', 'card pack', 'spare coins', 'matchbox', 'score book', 'chalk box', 'wax tin', 'ink bottle', 'spare net', 'dust board', 'apron', 'runners', 'table top'] });
  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: {}, drawn: { stencil: 'paint on the apron', 'printed label': 'print on the book, the matchbox and the cards' }, plain: 'one thing of the hospital ward: no rooms', dims: measure(group),
    anchors: { top: v(0, DIM.TOP, 0), board: v(0, DIM.TOP, -.09), front: v(0, DIM.TOP, .44), edge: v(0, DIM.TOP, HZ), drawer: v(0, AC, ZA + .35) },
    walk: { for: 1.6, legs: [{ name: 'the drawer', keys: [[0, 1.55, 1.45, 1.80, 0, .52, 0, 38], [2.5, .48, 1.30, 1.68, 0, .58, .24, 36], [5, -.60, 1.20, 1.58, 0, .59, .42, 34]].map(k => [k[0], ...k.slice(1, 7).map(a => a * scale), k[7]]) }], at: { 'table drawer': 1.6 } } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [2.05, 2.05, 2.55], look: [0, .42, 0], fov: 36, set: { open: { 'table drawer': 0 } } }, { pos: [.34, 1.34, 1.66], look: [0, .62, .64], fov: 32, set: { open: { 'table drawer': 1 } } }, { pos: [-1.20, 1.02, 1.22], look: [-.36, .66, .44], fov: 30, set: { open: { 'table drawer': 0 } } }] });
}
