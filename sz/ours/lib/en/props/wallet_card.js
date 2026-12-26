// props/wallet_card.js (Cons & Coins, on the Segment Zero engine): a worn brown leather WALLET with three cards and two folded notes: the cover folds open on its bending spine, each card and the notes slide out.
// Shapes: sz/ours/blender/wallet_card.py. Facts: sz/ours/models/proof/wallet_card/rounds.md. Takes the place of made/wallet_card. No bank, name or number of a real card is drawn.
// Units: metres, y = 0 underneath, +Z = the lower edge, the spine is at -X. Closed .115 x .090 x .011, open .23 wide.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors, walk }     K.set({ fold: 0..1 (1 = open), open: { 'card 1' | 'card 2' | 'card 3' | 'folded notes': 0..1 } })
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import * as MESH from './wallet_card_mesh.js';
import { kit, own, painted, used, thing, finer, RAD } from './hand_kit.js';

const TURN = 176, PIV = [-.0580, .00625], EDGE = [-.018, -.007, .004];
const face = i => painted(1370, 864, (c, w, h, R) => { const [a, b, t, sub] = [['#1f3a5c', '#3d6a94', 'PAY CARD', 'CREDIT'], ['#6d1f22', '#a3473c', 'SAVINGS CLUB', 'MEMBER'], ['#d9cfb4', '#efe8d4', 'PUBLIC LIBRARY', 'READER']][i], ink = i === 2 ? '#2a241c' : '#e9e2cf';
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = i === 2 ? 'rgba(60,40,20,.10)' : 'rgba(255,255,255,.08)'; c.lineWidth = 5; for (let k = 0; k < 26; k++) { c.beginPath(); c.arc(w * .95, h * 1.05, 90 + k * 52, 0, 7); c.stroke(); }
  c.fillStyle = ink; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '700 84px Georgia, serif'; c.fillText(t, 84, 110); c.textAlign = 'right'; c.font = '700 46px Arial, sans-serif'; c.fillText(sub, w - 84, 112);
  if (i < 2) { c.fillStyle = '#b99a55'; c.beginPath(); c.roundRect(110, 300, 190, 150, 22); c.fill(); c.strokeStyle = '#6d5726'; c.lineWidth = 5; for (const y of [350, 400]) { c.beginPath(); c.moveTo(110, y); c.lineTo(300, y); c.stroke(); } c.beginPath(); c.moveTo(205, 300); c.lineTo(205, 450); c.stroke(); c.fillStyle = ink; c.textAlign = 'left'; c.font = '700 84px "Courier New", monospace'; c.fillText('0000 0000 0000 0000', 110, 570); c.font = '700 50px "Courier New", monospace'; c.fillText('A. CUSTOMER', 110, 740); }
  else { c.fillStyle = '#2a241c'; for (let x = 110; x < w - 160;) { const l = 4 + R() * 13; c.fillRect(x, 560, l, 170); x += l + 5 + R() * 13; } }
  used(c, w, h, R, { stains: 12, a: .06, scratches: 260, dark: '20,16,12' }); }, { seed: 40 + i });

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx), hide = finer(own(S.leather, { color: '#49301f', roughness: .5, age: { uAgK: [.8, .55, .5, 5] } }), 5), plastic = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .34, clearcoat: .5, clearcoatRoughness: .2 });
  // the spine: one strip of leather bent between the two halves, its shape follows the fold
  const N = 16, G = new THREE.BufferGeometry(), nv = (N + 1) * 4, pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
  for (let i = 0; i < N; i++) { const a = i * 4, b = a + 4; idx.push(a, b, a + 1, b, b + 1, a + 1, a + 2, a + 3, b + 2, b + 2, a + 3, b + 3, a, a + 2, b, b, a + 2, b + 2, a + 1, b + 1, a + 3, b + 1, b + 3, a + 3); }
  for (let i = 0; i <= N; i++) for (let j = 0; j < 4; j++) uv.set([(j % 2) * .09, i / N * .018], (i * 4 + j) * 2);
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(idx); const skin = hide.clone(); skin.side = THREE.DoubleSide; const spine = new THREE.Mesh(G, skin); spine.name = 'spine'; spine.castShadow = spine.receiveShadow = true;
  const bend = k => { const a = TURN * RAD * k, rot = (x, y) => [PIV[0] + (x - PIV[0]) * Math.cos(a) - (y - PIV[1]) * Math.sin(a), PIV[1] + (x - PIV[0]) * Math.sin(a) + (y - PIV[1]) * Math.cos(a)];
    const A0 = [-.0480, .00275], B0 = rot(-.0518, .00972), A = [-.0552, .00275], B = rot(-.0552, .00972), q = .0052 - .0032 * k, A1 = [A[0] - q, A[1]], d = [-Math.cos(a) * q, -Math.sin(a) * q], B1 = [B[0] + d[0], B[1] + d[1]], T = .00062, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], bow = t => [0, 1].map(i => (1 - t) ** 3 * A[i] + 3 * t * (1 - t) ** 2 * A1[i] + 3 * t * t * (1 - t) * B1[i] + t ** 3 * B[i]), P = t => t < .125 ? mix(A0, A, t / .125) : t > .875 ? mix(B, B0, (t - .875) / .125) : bow((t - .125) / .75);   // its two ends lie flat between the leathers of the halves
    for (let i = 0; i <= N; i++) { const t = i / N, p = P(t), e = P(Math.min(1, t + .01)), f = P(Math.max(0, t - .01)), dx = e[0] - f[0], dy = e[1] - f[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * T, ny = dx / l * T; [[1, -.0446], [1, .0446], [-1, -.0446], [-1, .0446]].forEach(([s, z], j) => pos.set([p[0] + nx * s, Math.max(.0001, p[1] + ny * s), z], (i * 4 + j) * 3)); }
    G.attributes.position.needsUpdate = true; G.computeVertexNormals(); G.computeBoundingSphere(); G.computeBoundingBox(); };
  bend(0);
  const K = thing('wallet', { MESH, parent, scale, mats: { leather: hide, lining: own(S.cotton, { color: '#8a6f4e' }), thread: own(S.cotton, { color: '#c9a469' }), notes: S.notes, card_1: plastic('#1f3a5c'), card_2: plastic('#6d1f22'), card_3: plastic('#d9cfb4') },
    moves: [{ name: 'cover', key: 'fold', deg: TURN, axis: [0, 0, 1], motion: 'folds open on the spine', seal: ['spine'] }, ...[1, 2, 3].map(i => ({ name: `card ${i}`, m: .036, axis: [0, 0, -1], motion: 'slides out of its pocket' })), { name: 'folded notes', key: 'notes', m: .045, axis: [0, 0, -1], motion: 'drawn out of the note pocket' }],
    after: (st, node, home, k) => bend(k('cover')), drawn: { 'card face': 'print on the card', card: 'a printed card, .76 mm thick', 'folded notes': 'paper' }, grips: [{ name: 'cover edge', part: 'cover', kind: 'edge', at: new THREE.Vector3(.056, .030, .02), to: .5 }], anchors: { cards: [0, .009, -.028], middle: [0, .006, 0] },
    walk: { legs: [{ name: 'over the wallet', keys: [[0, .06, .20, .22, -.01, .004, 0, 34], [3, -.04, .24, .20, -.05, .004, 0, 36], [5, .05, .14, .12, 0, .006, -.02, 34], [8, .03, .14, .11, 0, .006, -.03, 34], [10, .05, .18, -.16, 0, .004, -.03, 36], [12, -.05, .26, .20, -.05, .004, 0, 36]] }], at: { cover: 1.2, 'card 1': 4.6, 'card 2': 5.8, 'card 3': 7.0, 'folded notes': 9.0 } } });
  K.inner.add(spine);
  for (const i of [1, 2, 3]) { const n = K.node[`card ${i}`], m = new THREE.Mesh(new THREE.PlaneGeometry(.0846, .0530).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: face(i - 1), roughness: .36, clearcoat: .5, clearcoatRoughness: .2, alphaMap: corner(), alphaTest: .5 }));
    m.name = 'card face'; m.receiveShadow = true; m.position.set(0, .0041 + .0017 * i - .00070 + .00003 - n.position.y, EDGE[i - 1] + .0118 - n.position.z); n.add(m); }
  K.dims = { ...K.dims, OPEN: .232 }; return K;
}
// the rounded corners of a card
function corner() { return painted(512, 322, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, w, h, 19); c.fill(); }, { data: true }); }
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { 'card 1': 0, 'card 2': 0, 'card 3': 0, 'folded notes': 0 };
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [.10, .28, .31], look: [-.002, .004, 0], fov: 32, set: { fold: 0, open: shut } }, { pos: [-.33, .33, .26], look: [-.055, .002, 0], fov: 38, set: { fold: 1, open: shut } },
    { pos: [.09, .20, .16], look: [0, .006, -.012], fov: 36, set: { fold: 1, open: { ...shut, 'card 1': .5, 'folded notes': .7 } } }, { pos: [.16, .20, .26], look: [-.03, .03, 0], fov: 38, set: { fold: .45, open: shut } }] });
}
