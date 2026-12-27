// props/note_fold.js (Cons & Coins, on the Segment Zero engine): a small stack of play money folded once in the middle, as a shopkeeper holds his takings: nine paper notes in three plain colours
// with a frame, waves and an empty oval, no number, no picture, no lettering, no real design. One flat note alone: props/play_note.js. 1.5x real size (SZ rule for held things).
// Frame: metres, Y up, origin = the grip just under the fold, the fold along Z (across the closed fist). The fist closes over the fold, the two halves hang down under it. Set down, it stands like a tent.
//   build(ctx) → { group, grips, opens, set({ spread: 0..1 }) }: how far the halves stand apart (.35 as built)
// demo(ctx): ?m=props/note_fold.
import * as M from '../kit/mat.js';
import { sheet } from './bazaar_bits.js';
const { THREE } = M, W = .122, SPLIT = -.012, HX = .019, HY = -.021, COLS = ['#b48ad6', '#7fc9a6', '#f0a268'], DARK = ['#6a3f97', '#2c7a58', '#a9541f'];
export const paper = k => M.memo('playnote' + k, () => { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = COLS[k]; x.fillRect(0, 0, 512, 1024);
  x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 5; for (let i = -6; i < 40; i++) { x.beginPath(); for (let y = 0; y <= 1024; y += 16) { const u = i * 34 + 26 * Math.sin(y / 90 + i * .3); y ? x.lineTo(u, y) : x.moveTo(u, y); } x.stroke(); }
  x.strokeStyle = DARK[k]; x.lineWidth = 16; x.strokeRect(30, 30, 452, 964); x.lineWidth = 5; x.strokeRect(54, 54, 404, 916);
  for (const y of [250, 774]) { x.beginPath(); x.ellipse(256, y, 118, 150, 0, 0, 7); x.fillStyle = '#fff6e4'; x.fill(); x.lineWidth = 12; x.stroke(); x.beginPath(); x.ellipse(256, y, 88, 118, 0, 0, 7); x.lineWidth = 4; x.stroke(); }   // empty ovals, one on each half
  x.globalAlpha = .12; x.fillStyle = '#5a3a20'; for (let i = 0; i < 46; i++) { x.beginPath(); x.arc((i * 197) % 512, (i * 353) % 1024, 5 + i % 9, 0, 7); x.fill(); } x.globalAlpha = 1;   // handled paper
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .82, side: THREE.DoubleSide, envMapIntensity: .7 }); });
// one note: from the end of one half over the fold to the end of the other; s0..s1 = the stretch to build (its length from the fold), r = its radius at the fold
function note(r, la, lb, splay, dz, curl, y0, y1, side) {
  const P = [], arc = 10, a0 = splay, q = (sg, s) => { const y = -r * Math.sin(a0) - s * Math.cos(a0), x = sg * (r * Math.cos(a0) + s * Math.sin(a0) + curl * (s / la) ** 2 * .012); return [x, y + .012, s]; };
  const full = []; for (let i = 0; i <= 18; i++) full.push([...q(-1, la * (1 - i / 18)), (1 - i / 18) * la + 1e-9]); for (let i = 1; i < arc; i++) { const a = Math.PI + a0 - (Math.PI + 2 * a0) * i / arc; full.push([r * Math.cos(a), r * Math.sin(a) + .012, 0, 0]); } for (let i = 0; i <= 18; i++) full.push([...q(1, lb * i / 18), lb * i / 18 + 1e-9]);
  const n = full.length; const cut = side ? y1 : y0;   // the two pieces meet on the line y = cut: a point is put there
  full.forEach(([x, y], i) => { const f = full[i - 1]; if (f && (f[1] - cut) * (y - cut) < 0) { const u = (cut - f[1]) / (y - f[1]), xx = f[0] + (x - f[0]) * u; if (!side || Math.sign(xx) === side) P.push([xx, cut, (i - 1 + u) / (n - 1)]); } if (y <= y1 && y >= y0 && (!side || Math.sign(x) === side)) P.push([x, y, i / (n - 1)]); });
  const pos = [], uv = [], idx = [], Z = 6; for (const [x, y, v] of P) for (let j = 0; j <= Z; j++) { const z = (j / Z - .5) * W; pos.push(x, y, z + dz); uv.push(j / Z, v); }
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < Z; j++) { const a = i * (Z + 1) + j, b = a + 1, c = a + Z + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const inkM = new THREE.MeshBasicMaterial({ color: '#1d1722', side: THREE.DoubleSide });
export function build() {
  const group = new THREE.Group(); group.name = 'folded notes'; const handle = new THREE.Group(); handle.name = 'handle'; const body = new THREE.Group(); body.name = 'notes halves'; group.add(handle, body);
  for (const g of [handle, body]) g.position.set(HX, HY, 0);   // the handle lies 1.9 cm behind the middle of the palm (+X, away from the viewer), so the closed fist covers it, its fold just over it
  const add = (par, g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const make = spread => { for (const p of [handle, body]) for (const o of [...p.children]) { p.remove(o); o.geometry.dispose(); }
    const N = 9, SP = .1 + .32 * spread;
    for (let i = 0; i < N; i++) { const r = .0045 + i * .0014, h = Math.sin(i * 12.9) * .5 + .5, la = .118 + .012 * (1 - i / N) + .006 * h, lb = .118 + .012 * (1 - i / N) + .006 * (1 - h), sp = SP * (.72 + .28 * i / N), dz = (h - .5) * .004, cu = .4 + h, m = paper((i + 1) % 3);
      add(handle, note(r, la, lb, sp, dz, cu, SPLIT, 1), m); for (const s of [-1, 1]) add(body, note(r, la, lb, sp, dz, cu, -1, SPLIT, s), m); }
    // the ink line: the outside of the stack, a little larger, behind it (a thin frame round the faces, not a sheet over them)
    const o = N - 1, r = .0045 + o * .0014, la = .1275; for (const s of [-1, 1]) for (const e of [-1, 1]) { const g = note(r + .0006, la, la, SP * .97, 0, .9, -1, SPLIT, s); g.scale(1, 1, .026).translate(0, 0, e * (W / 2 + .0038)); add(body, g, inkM); }
    for (const e of [-1, 1]) { const g = note(r + .0006, la, la, SP * .97, 0, .9, SPLIT, 1); g.scale(1, 1, .026).translate(0, 0, e * (W / 2 + .0038)); add(handle, g, inkM); }
    for (const s of [-1, 1]) { const x = s * (r * Math.cos(SP) + la * Math.sin(SP) + .009), y = .012 - r * Math.sin(SP) - la * Math.cos(SP); add(body, new THREE.BoxGeometry(.0034, .0034, W + .0108).translate(x, y, 0), inkM); } };
  make(.35); handle.userData.hold = { kind: 'bail' };
  const K = { group, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], fixed: { handle: 'the fold of the paper' }, opens: [], set(p = {}) { if (p.spread != null) make(Math.max(0, Math.min(1, +p.spread))); return K; } };
  return K;
}
export const demo = ctx => sheet(ctx, build, { who: 'jugaadu', look: -.05, turn: Math.PI / 2, at: [.42, .98, .22] });
