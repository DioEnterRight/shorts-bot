// props/sign_board.js (Cons & Coins, on the Segment Zero engine): a PAINTED SIGN BOARD of the 1890s, carried in two hands: three planed yellow pine boards laid edge to edge, two ledges
// screwed across their back, a cream ground over front and edges, a red border, one big number in black between two chalk lines. The number is changed on screen by a brush: the 2 of
// 20,000 is painted out and a 4 painted over it in three strokes; the old figure stays faintly there under the fresh cream.
// Facts and what is assumed: sz/ours/models/proof/sign_board/rounds.md.
// Units: metres, real size. ORIGIN = the middle of the bottom edge; the painted face looks along +Z; .9 wide (X), .6 high (Y), .03 thick (Z) and .018 of ledge behind it.
//   const B = board(ctx) → Group 'board'; B.userData.set({ k })   k = 0 "20,000" … 1 "40,000" (the 2 painted out by .4, the 4 drawn .4 → 1)
//   build(ctx, { scale = 1, parent }) → { group, set, grips, dims };   set({ k, turn: 0..1 }) turn shows the back (a film leaves it at 0)
//   BOARD = { w, h, d, digit }  sizes, and where the first figure sits on the face (local x, y); STROKES = the three strokes of the 4 (local x, y), for the brush
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mesh, sheet, paint, specks, rig } from './desk_kit.js';

const { G } = M;
export const BOARD = { w: .9, h: .6, d: .03, digit: [-.27, .3] };
export const STROKES = [[[-.250, .428], [-.322, .243]], [[-.324, .243], [-.212, .243]], [[-.247, .405], [-.247, .176]]];
// the figures, drawn here as a sign writer builds them (no font of the machine: the film is drawn on several machines): .26 high, .122 from one to the next, the comma takes .052
const FIG = { h: .26, w: .104, y: .17, pitch: .122, comma: .052 };
const CREAM = '#efe3c2', RED = '#a8262a', INK = '#1d1a18', LEDGE = .018, N = 3;
const rnd = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };

// a rounded box whose back (looking along -Z) and the rest are two geometries; the uv is the place on the whole face, so one picture runs over all boards and round their edges
function plank(w, h, d, y) {
  const g = G.rbox(w, h, d, .0022, 2), s = g.index ? g.toNonIndexed() : g, P = s.attributes.position, Nm = s.attributes.normal, out = [[], []];
  for (let i = 0; i < P.count; i += 3) { const nz = Nm.getZ(i) + Nm.getZ(i + 1) + Nm.getZ(i + 2); out[nz < -2.2 ? 1 : 0].push(i, i + 1, i + 2); }
  return out.map(ix => { const q = new THREE.BufferGeometry(), p = [], n = [], u = []; for (const i of ix) { p.push(P.getX(i), P.getY(i) + y, P.getZ(i)); n.push(Nm.getX(i), Nm.getY(i), Nm.getZ(i)); u.push(P.getX(i) / BOARD.w + .5, (P.getY(i) + y) / BOARD.h); }
    q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return q; });
}

export function build(ctx, { scale = 1, parent = null } = {}) {
  const { group, inner } = rig('board', scale, parent), { w, h, d } = BOARD;
  // the painted face
  const W = 1536, H = 1024, px = x => W * (x / w + .5), py = y => H * (1 - y / h), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x2 = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const U = W / w, at = n => BOARD.digit[0] + FIG.pitch * n + (n > 1 ? FIG.comma : 0);   // px of a metre; the middle of figure n (0 = the first)
  const nought = (k, x) => { const cx = px(x), cy = py(FIG.y + FIG.h / 2); k.beginPath(); k.ellipse(cx, cy, FIG.w / 2 * U, (FIG.h / 2 + .003) * U, 0, 0, 2 * Math.PI); k.closePath(); k.moveTo(cx + FIG.w * .215 * U, cy); k.ellipse(cx, cy, FIG.w * .215 * U, (FIG.h / 2 - .017) * U, 0, 0, 2 * Math.PI); k.closePath(); k.fill('evenodd'); };
  const comma = (k, x) => { const cx = px(x), cy = py(FIG.y + .018), q = .020 * U; k.beginPath(); k.arc(cx, cy, q, 0, 7); k.fill(); k.beginPath(); k.moveTo(cx + q * .98, cy - q * .2); k.quadraticCurveTo(cx + q * 1.35, cy + q * 1.9, cx - q * .75, cy + q * 2.75); k.quadraticCurveTo(cx + q * .55, cy + q * 1.6, cx - q * .1, cy + q * .8); k.closePath(); k.fill(); };
  const two = (k, x) => {   // the bow as a band that swells on the right, a round end on the left, and the foot
    const X = u => px(x + u * FIG.w / 2), Y = v => py(FIG.y + v * FIG.h), C = new THREE.CatmullRomCurve3([[-.70, .74], [-.62, .89], [-.18, .972], [.34, .93], [.62, .755], [.48, .55], [.02, .33], [-.50, .16], [-.80, .055]].map(([u, v]) => new THREE.Vector3(X(u), Y(v), 0))), n = 60, L = [], R = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPointAt(t), d = C.getTangentAt(t), hw = (.0050 + .0125 * Math.exp(-(((t - .47) / .17) ** 2)) + .003 * t) * U; L.push([p.x - d.y * hw, p.y + d.x * hw]); R.push([p.x + d.y * hw, p.y - d.x * hw]); }
    k.beginPath(); [...L, ...R.reverse()].forEach((q, i) => i ? k.lineTo(...q) : k.moveTo(...q)); k.closePath(); k.fill(); k.beginPath(); k.arc(X(-.62), Y(.745), .0165 * U, 0, 7); k.fill();
    k.beginPath(); k.moveTo(X(-.92), Y(0)); k.lineTo(X(.86), Y(0)); k.lineTo(X(1.0), Y(.27)); k.lineTo(X(.90), Y(.27)); k.quadraticCurveTo(X(.80), Y(.135), X(.45), Y(.135)); k.lineTo(X(-.70), Y(.125)); k.closePath(); k.fill(); };
  let drawn = -1, still = null;
  const ground = () => {   // all that never changes: the cream ground with its brush marks, the border, the chalk lines, the five figures that stay
    const g = document.createElement('canvas'); g.width = W; g.height = H; const k = g.getContext('2d');
    k.fillStyle = CREAM; k.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { k.fillStyle = `rgba(${rnd(i + 5) > .5 ? '255,250,232' : '126,98,58'},${.03 + .05 * rnd(i + 9)})`; k.fillRect(rnd(i) * W - 120, rnd(i + 77) * H, 90 + 340 * rnd(i + 31), 1 + 2 * rnd(i + 13)); }   // the brush went along the boards
    for (let i = 1; i < N; i++) { k.fillStyle = 'rgba(96,72,40,.30)'; k.fillRect(0, H * i / N - 1.5, W, 3); }   // the paint has cracked a little along the joints
    k.strokeStyle = RED; k.lineWidth = W * .025; k.strokeRect(W * .036, W * .036, W * .928, H - W * .072);
    k.strokeStyle = 'rgba(120,120,128,.34)'; k.lineWidth = 2; for (const y of [py(FIG.y + FIG.h), py(FIG.y)]) { k.beginPath(); k.moveTo(W * .07, y); k.lineTo(W * .93, y); k.stroke(); }   // the snapped chalk lines the figures stand between
    k.fillStyle = INK; for (const n of [1, 2, 3, 4]) nought(k, at(n)); comma(k, at(1) + FIG.pitch / 2 + FIG.comma / 2 - .002);
    k.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 160; i++) { k.fillStyle = `rgba(255,240,205,${.02 + .03 * rnd(i + 3)})`; k.fillRect(rnd(i + 41) * W, H * (.27 + .46 * rnd(i + 59)), 60 + 200 * rnd(i + 8), 1.5); }
    return g; };
  const draw = k => { const q = Math.round(Math.max(0, Math.min(1, k)) * 60) / 60; if (q === drawn) return; drawn = q;
    still = still || ground(); x2.globalAlpha = 1; x2.drawImage(still, 0, 0);
    x2.fillStyle = INK; two(x2, at(0));
    const out = Math.min(1, q / .4), four = Math.max(0, (q - .4) / .6);
    if (out > 0) for (let i = 0, n = 11, y0 = py(FIG.y + FIG.h + .012), dy = (FIG.h + .022) * U / n, x0 = px(at(0) - FIG.w / 2), fw = FIG.w * U; i < n; i++) { const a = x0 - 8 - 12 * rnd(i + 2), b = x0 + (fw + 4 + 9 * rnd(i + 21)) * out;   // fresh cream in level strokes with ragged ends; the 2 shows through a little
      x2.fillStyle = i % 2 ? 'rgba(245,234,204,.93)' : 'rgba(242,230,198,.93)'; x2.beginPath(); x2.roundRect(a, y0 + i * dy, Math.max(1, b - a), dy + .6, 5); x2.fill(); }
    if (four > 0) { x2.fillStyle = INK; const WD = [.017 * U, .019 * U, .036 * U];   // a sign writer's 4: thin slope, thin bar, thick stem
      STROKES.forEach(([[ax, ay], [bx, by]], i) => { const u = Math.max(0, Math.min(1, four * 3 - i)); if (u <= 0) return;
        const a = [px(ax), py(ay)], b = [px(bx), py(by)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, r = WD[i] / 2, e = L * u;
        const P = (s, t) => [a[0] + dx * s - dy * t, a[1] + dy * s + dx * t]; x2.beginPath(); x2.moveTo(...P(-r * .5, -r)); x2.lineTo(...P(e, -r)); x2.quadraticCurveTo(...P(e + r * .7, 0), ...P(e, r)); x2.lineTo(...P(-r * .5, r)); x2.closePath(); x2.fill();
        if (i === 2 && u >= 1) { x2.beginPath(); x2.roundRect(b[0] - r * 1.75, b[1] - r * .42, r * 3.5, r * .62, r * .2); x2.fill(); } }); }   // the foot of the stem
    tex.needsUpdate = true; };
  draw(0);
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: .62, envMapIntensity: .55 });
  const pine = paint(512, 512, (k, a, b) => { k.fillStyle = '#c79f68'; k.fillRect(0, 0, a, b); for (let i = 0; i < 260; i++) { k.fillStyle = `rgba(${i % 3 ? '122,76,34' : '236,204,150'},${.05 + .10 * rnd(i)})`; k.fillRect(0, rnd(i + 7) * b, a, 1 + 2.4 * rnd(i + 17)); }
    for (const [u, v, r] of [[.22, .16, 9], [.71, .52, 11], [.42, .83, 8]]) { k.fillStyle = 'rgba(96,52,22,.75)'; k.beginPath(); k.ellipse(u * a, v * b, r * 1.5, r, 0, 0, 7); k.fill(); k.strokeStyle = 'rgba(112,66,30,.35)'; k.lineWidth = 2; for (let j = 1; j < 4; j++) { k.beginPath(); k.ellipse(u * a, v * b, r * (1.5 + j * 1.1), r * (1 + j * .32), 0, 0, 7); k.stroke(); } }
    specks(k, a, b, 500, 'rgba(80,48,20,.18)', 2, 6); }, { roughness: .84, envMapIntensity: .5 });
  const lh = h / N, front = [], back = []; for (let i = 0; i < N; i++) { const [f, b] = plank(w, lh, d, lh * (i + .5)); front.push(f); back.push(b); }
  inner.add(mesh(G.merge(front), face, 'board face', 0, 0, 0), mesh(G.merge(back), pine, 'board body', 0, 0, 0));
  // the ledges: across the back, upright, a little short of the edges, two screws into each board
  const ledge = paint(128, 512, (k, a, b) => { k.fillStyle = '#b98f58'; k.fillRect(0, 0, a, b); for (let i = 0; i < 70; i++) { k.fillStyle = `rgba(${i % 3 ? '104,64,28' : '226,192,138'},${.06 + .12 * rnd(i + 2)})`; k.fillRect(rnd(i + 5) * a, 0, 1 + 2 * rnd(i + 11), b); } }, { roughness: .84, envMapIntensity: .5 });
  const iron = M.matte('#5a544c', .5), dark = M.matte('#1c1916', .9), heads = [], slots = [], zb = -d / 2 - LEDGE;
  for (const x of [-.3, .3]) { const g = G.rbox(.06, h - .06, LEDGE + .0005, .003, 2), U = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / .06 + .5, P.getY(i) / (h - .06) + .5);
    inner.add(mesh(g, ledge, 'board batten', x, h / 2, -d / 2 - LEDGE / 2 + .00025));
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const sx = x + s * .013, sy = lh * (i + .5) + s * .045, a = rnd(i * 7 + s + x * 10) * 3;
      heads.push(new THREE.CylinderGeometry(.0046, .0046, .0014, 14).rotateX(Math.PI / 2).translate(sx, sy, zb - .0003)); slots.push(G.rbox(.0078, .0013, .0008, .0002, 1).rotateZ(a).translate(sx, sy, zb - .0009)); } }
  const flat = l => G.merge(l.map(g => g.index ? g.toNonIndexed() : g));
  inner.add(mesh(flat(heads), iron, 'board screws', 0, 0, 0), mesh(flat(slots), dark, 'board screw slots', 0, 0, 0));

  const set = ({ k, turn } = {}) => { if (k != null) draw(k); if (turn != null) inner.rotation.y = Math.PI * turn; return api; };
  const api = { group, set, opens: [], sections: [], plain: 'a board: three boards screwed to two ledges, nothing on it opens', fixed: { 'board batten': 'screwed on', 'board screws': 'driven home' }, drawn: {},
    grips: [{ kind: 'sides', name: 'side edges', at: [0, .03, 0] }], dims: { w: w * scale, h: h * scale, d: (d + LEDGE) * scale } };
  group.userData.set = set; return api;
}

// for the film: the Group itself
export const board = ctx => build(ctx).group;

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [.30, .42, 2.1], look: [0, .30, 0], fov: 46, set: { k: 0, turn: 0 } }, { pos: [-.45, .36, .80], look: [-.235, .30, 0], fov: 36, set: { k: .72, turn: 0 } },
    { pos: [.75, .48, 1.95], look: [0, .29, 0], fov: 46, set: { k: 1, turn: 0 } }, { pos: [.70, .55, 1.95], look: [0, .30, 0], fov: 46, set: { k: 1, turn: 1 } }] });
}
