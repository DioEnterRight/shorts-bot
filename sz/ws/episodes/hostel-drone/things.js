// things.js (Cons & Coins, film "hostel-drone"): the small things and the crowd. Metres, Y up. Own design: no brand, no real banknote, only our own words.
// Every export but crowd and demo gives a THREE.Group. teaGlass is async; "await" any of them is safe.
//   scrapCart(ctx)  scrap man's hand cart, loaded. Deck top y .875, shafts toward +X, front toward +Z.
//   handScale(ctx)  hook scale: origin = hook ring (grip 'handle'), pan floor at y -.75, pan .80 wide. set({ load: 0..1 }) turns the needle.
//   note(ctx)       crumpled ten note, .14 x .063, lies flat (XZ), face up.
//   tag(ctx)        paper tag .20 x .11 on a .28 thread, origin = upper end of the thread. set({ struck: 0..1, pull: [x, y, z] | null, face: [x, y, z] | null }); pull = world point where fingers pinch the lower edge, face = the camera.
// Held things have their origin where the hand closes: pen (along X, tip +X, on the table y = .009), torch (along Z, lens +Z, y = .036), remote and tape (y = .024),
// note (its middle), pot (in the handle, foot .455 below). teaGlass and samosa stand on their foot (hold the glass .065 above it).
//   torch(ctx)      userData.lamp = 0..1 (or set({ lamp })).
//   remote(ctx)     .2 wide, antenna toward +Z; set({ l: [x, y], r: [x, y] }) sticks -1..1.   tape(ctx)  blue roll, lies flat.
//   teaGlass(ctx)   cutting chai (1.5x); set({ t }) moves the steam.   samosa(ctx)  steel plate with samosas (1.5x); set({ left }).   pot(ctx)  big steel pot; set({ bail: rad }).
//   userData.anchors.grip = local point where the hand closes (the held part is named 'handle', userData.szGrip = 'handle').
//   crowd(ctx, R6, CAST_IN, list) -> { figs, draw(t, state, show = true), visible(i, t) }  (see below)
import * as THREE from 'three';
import * as M from './kit/mat.js';
import { PARTS, LEND } from './sets/bazaar.js';
import { bbox, revolve } from './sets/news_kit.js';
import { part } from './props/bazaar_bits.js';
import { build as samosaPlate } from './props/samosa_plate.js';
import { build as wardTea } from './props/ward_tea.js';
import { inTone, TONE, hairDo, braid, G_SLIM, G_MID, SNEAK, area, OUT } from './cast/in_kit.js';

const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
const sst = u => { u = clamp(u); return u * u * (3 - 2 * u); }, hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mat = (hex, rough = .7) => M.matte(hex, rough), shine = (hex, rough = .28) => M.paint(hex, { rough }), steel = (r = .28) => M.steel(r);
const group = (name, grip) => { const g = new THREE.Group(); g.name = name; if (grip) { g.userData.szGrip = 'handle'; g.userData.anchors = { grip }; } return g; };
const add = (par, geo, m, at = [0, 0, 0], rot = null, line = 0) => { const o = part(par, geo, m, line); const all = line ? par.children.slice(-2) : [o]; for (const q of all) { q.position.set(...at); if (rot) q.rotation.set(...rot); } return o; };
const cyl = (r, h, seg = 24, b = Math.min(.004, r * .3, h * .3)) => revolve([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], seg);
const torus = (r, t, seg = 32, arc = TAU) => new THREE.TorusGeometry(r, t, 10, seg, arc);
const rod = (par, a, b, r, m) => { const p = V(...a), d = V(...b).sub(p), l = d.length(), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), m); o.position.copy(p).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.castShadow = true; par.add(o); return o; };
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, x, t }; }
const printed = (t, rough = .85, glow = .08) => new THREE.MeshStandardMaterial({ map: t, roughness: rough, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: glow });
const font = () => LEND.font();

// ── scrap cart ───────────────────────────────────────────────────────────────────────────────────────────────
export function scrapCart(ctx) {
  const g = group('scrap cart'), cart = PARTS.cart_open(ctx); g.add(cart); cart.traverse(o => { if (o.isMesh && /label/.test(o.name + ' ' + (o.material.name || ''))) o.visible = false; });
  const Y = .875, card = [mat('#b8874f', .9), mat('#a8743f', .9), mat('#c99a62', .9)], tapeM = mat('#d9c38a', .5);
  const carton = (x, y, z, w, h, d, ry, k) => { const c = group('carton'); c.position.set(x, y + h / 2, z); c.rotation.y = ry; add(c, bbox(w, h, d, .012), card[k % 3]); add(c, bbox(w * .16, .004, d + .004, .001), tapeM, [0, h / 2 + .001, 0]); add(c, bbox(w * .16, h * .34, .004, .001), tapeM, [0, h * .33, d / 2 + .002]); add(c, bbox(w + .003, .003, .006, .001), mat('#7a5530'), [0, h / 2 + .002, 0]); g.add(c); };
  carton(-.62, Y, -.14, .42, .30, .46, .12, 0); carton(-.58, Y + .30, -.16, .30, .22, .30, -.3, 2); carton(-.17, Y, -.22, .36, .24, .34, -.1, 1); carton(-.64, Y, .27, .28, .16, .24, -.2, 2);
  // newspapers in tied bundles
  const news = canvas(256, 192, (x, w, h) => { x.fillStyle = '#e6e0cf'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a3733'; x.fillRect(14, 14, w - 28, 22); x.fillStyle = '#77726a'; for (let c = 0; c < 3; c++) for (let r = 0; r < 14; r++) x.fillRect(14 + c * 78, 48 + r * 10, 70 - (r * 7 + c * 11) % 17, 4); x.fillStyle = '#9a958a'; x.fillRect(92, 60, 70, 50); });
  const bundle = (x, y, z, n, ry) => { const b = group('papers'); b.position.set(x, y, z); b.rotation.y = ry; for (let i = 0; i < n; i++) add(b, bbox(.34 - (i % 3) * .008, .017, .25, .003), mat(i % 2 ? '#d9d2bf' : '#e8e2d2', .95), [(hash(i + x) - .5) * .018, .0095 + i * .018, (hash(i * 3 + z) - .5) * .018]);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(.33, .24), printed(news.t)); top.rotation.x = -PI / 2; top.position.y = n * .018 + .002; b.add(top); const H = n * .018 + .006, tw = mat('#8a6a3a');
    add(b, bbox(.012, H, .262, .003), tw, [.03, H / 2, 0]); add(b, bbox(.352, H, .012, .003), tw, [0, H / 2, -.02]); g.add(b); };
  bundle(.18, Y, .24, 7, .15); bundle(.19, Y + .134, .23, 5, -.2); bundle(-.2, Y, .24, 6, -.1);
  // old tins
  const tin = (x, y, z, r, h, c, rot = null) => { const t = group('tin'); t.position.set(x, y, z); if (rot) t.rotation.set(...rot); add(t, cyl(r, h, 24, .006), steel(.42)); add(t, cyl(r + .0015, h * .55, 24, .002), shine(c, .4)); for (const s of [-1, 1]) add(t, torus(r, .0045, 24), steel(.3), [0, s * (h / 2 - .006), 0], [PI / 2, 0, 0]); g.add(t); };
  tin(.52, Y + .09, -.30, .075, .18, '#2f6fa8'); tin(.70, Y + .075, -.20, .06, .15, '#c94a3a'); tin(.55, Y + .24, -.29, .055, .12, '#3f8a5a'); tin(.45, Y + .10, -.06, .085, .20, '#d8c9a0'); tin(.76, Y + .055, .02, .055, .15, '#7a4a8a', [0, .5, PI / 2]);
  // bottles
  const prof = [[0, 0], [.038, 0], [.042, .012], [.042, .16], [.036, .185], [.016, .215], [.015, .27], [.018, .272], [.018, .284], [0, .284]];
  const gl = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .08, metalness: 0, clearcoat: 1, transparent: true, opacity: .82, envMapIntensity: 1.4 }), GL = [gl('#2f7a4a'), gl('#8a4f1e'), gl('#9ac8c0')];
  [[.56, .20], [.66, .28], [.75, .18], [.60, .35], [.73, .34], [.50, .29]].forEach(([x, z], i) => add(g, revolve(prof, 20, true), GL[i % 3], [x, Y, z]));
  // an old bicycle wheel leaning on the load, and a bent pipe
  const w = group('wheel'); w.position.set(-.05, Y + .33, -.43); w.rotation.set(-.17, 0, 0); add(w, torus(.315, .024, 48), mat('#2a2628', .8)); add(w, torus(.286, .011, 48), steel(.35)); add(w, cyl(.028, .07, 16), steel(.3), [0, 0, 0], [PI / 2, 0, 0]);
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; rod(w, [Math.cos(a) * .026, Math.sin(a) * .026, i % 2 ? .02 : -.02], [Math.cos(a + .18) * .282, Math.sin(a + .18) * .282, 0], .0022, steel(.35)); } g.add(w);
  rod(g, [-.85, Y + .34, .1], [.2, Y + .30, -.36], .016, M.rust()); rod(g, [-.82, Y + .36, .18], [.3, Y + .28, -.34], .011, M.rust());
  // the dealer's board
  const b = canvas(1024, 176, (x, W, H) => { x.fillStyle = '#2f5f8a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#f3e2bd'; x.lineWidth = 10; x.strokeRect(12, 12, W - 24, H - 24); x.fillStyle = '#ffe9a8'; x.font = `800 100px ${font()}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('कबाड़ी  •  रद्दी', W / 2, H / 2 + 8); });
  add(g, bbox(1.30, .235, .014, .004), mat('#8a5a30'), [0, .69, .499]); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.26, .216), printed(b.t)); face.position.set(0, .69, .5075); g.add(face);
  return g;
}

// ── hook scale ───────────────────────────────────────────────────────────────────────────────────────────────
export function handScale(ctx) {
  const g = group('hand scale', [0, 0, 0]), brass = M.brass(.3), iron = M.iron(.45), st = steel(.3);
  add(g, torus(.042, .009), iron, [0, 0, 0], null, .003).name = 'handle';
  rod(g, [0, -.04, 0], [0, -.085, 0], .011, iron); add(g, cyl(.018, .025), iron, [0, -.085, 0]);
  add(g, cyl(.105, .05, 40, .01), brass, [0, -.195, 0], [PI / 2, 0, 0], .0035); add(g, torus(.097, .008, 40), st, [0, -.195, .026]); add(g, torus(.097, .008, 40), st, [0, -.195, -.026]);
  const d = canvas(512, 512, (x, W) => { x.fillStyle = '#f6efdc'; x.beginPath(); x.arc(256, 256, 256, 0, TAU); x.fill(); x.strokeStyle = '#2a2430'; x.fillStyle = '#2a2430'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 46px ${font()}`;
    for (let i = 0; i < 50; i++) { const a = -PI / 2 + i / 50 * TAU, r = i % 5 ? 228 : 208; x.lineWidth = i % 5 ? 4 : 9; x.beginPath(); x.moveTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); x.lineTo(256 + Math.cos(a) * 244, 256 + Math.sin(a) * 244); x.stroke(); }
    ['०', '५', '१०', '१५', '२०', '२५', '३०', '३५', '४०', '४५'].forEach((s, i) => { const a = -PI / 2 + i / 10 * TAU; x.fillText(s, 256 + Math.cos(a) * 168, 256 + Math.sin(a) * 168 + 4); }); x.font = `800 38px ${font()}`; x.fillText('किलो', 256, 340); });
  const dm = printed(d.t, .4, .12), needles = [];
  for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(.091, 48), dm); f.position.set(0, -.195, s * .0285); if (s < 0) f.rotation.y = PI; g.add(f);
    const n = group('needle'); n.position.set(0, -.195, s * .032); add(n, bbox(.008, .085, .003, .001), shine('#c42a20'), [0, .028, 0]); add(n, cyl(.012, .006), iron, [0, 0, 0], [PI / 2, 0, 0]); g.add(n); needles.push([n, s]); }
  rod(g, [0, -.29, 0], [0, -.335, 0], .009, iron); add(g, torus(.018, .006, 20), iron, [0, -.34, 0]);
  const Ya = -.355, rim = .392, yr = -.722, link = torus(.0135, .0038, 14), N = 24, inst = new THREE.InstancedMesh(link, st, N * 3), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(1, 1.45, 1); inst.castShadow = true;
  for (let c = 0; c < 3; c++) { const a = PI / 2 + c * TAU / 3 + PI / 3, A = V(0, Ya, 0), B = V(Math.cos(a) * rim, yr, Math.sin(a) * rim), dir = B.clone().sub(A).normalize(); q.setFromUnitVectors(V(0, 1, 0), dir);
    for (let i = 0; i < N; i++) { q2.setFromAxisAngle(dir, i % 2 * PI / 2 + c).multiply(q); m4.compose(A.clone().lerp(B, (i + .5) / N), q2, sc); inst.setMatrixAt(c * N + i, m4); } add(g, torus(.012, .004, 14), iron, [B.x, B.y - .006, B.z], [0, -a, 0]); }
  g.add(inst);
  const pan = revolve([[0, -.772], [.30, -.772], [.375, -.760], [.400, -.730], [.404, -.720], [.396, -.716], [.386, -.726], [.366, -.744], [.30, -.750], [0, -.750]], 64, true);
  add(g, pan, steel(.34), [0, 0, 0], null, .0035); add(g, torus(.4, .0075, 64), brass, [0, -.72, 0], [PI / 2, 0, 0]);
  const set = ({ load = .24 } = {}) => needles.forEach(([n, s]) => { n.rotation.z = -s * load * TAU; }); set(); g.userData.set = set; g.userData.anchors.pan = [0, -.75, 0];
  return g;
}

// ── the ten note ─────────────────────────────────────────────────────────────────────────────────────────────
export function note(ctx) {
  const g = group('note', [-.05, .006, 0]), W = .14, H = .063;
  const c = canvas(1024, 460, (x, w, h) => { x.fillStyle = '#a8d8b8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1f5f4a'; x.lineWidth = 16; x.strokeRect(26, 26, w - 52, h - 52); x.lineWidth = 4;
    for (let k = 0; k < 9; k++) { x.beginPath(); for (let i = 0; i <= 100; i++) { const u = i / 100, y = 70 + k * 40 + Math.sin(u * 19 + k) * 14; i ? x.lineTo(50 + u * (w - 100), y) : x.moveTo(50, y); } x.strokeStyle = 'rgba(31,95,74,.28)'; x.stroke(); }
    x.fillStyle = '#d9f0e0'; x.beginPath(); x.ellipse(w / 2, h / 2, 215, 165, 0, 0, TAU); x.fill(); x.strokeStyle = '#1f5f4a'; x.lineWidth = 9; x.stroke(); x.fillStyle = '#17402f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 250px ${font()}`; x.fillText('१०', w / 2, h / 2 + 18);
    x.font = `800 82px ${font()}`; for (const [a, b] of [[120, 100], [w - 120, h - 90], [w - 120, 100], [120, h - 90]]) x.fillText('१०', a, b); x.strokeStyle = 'rgba(20,60,45,.30)'; x.lineWidth = 5; for (const [a, b] of [[.31, .42], [.52, .47], [.74, .70]]) { x.beginPath(); x.moveTo(a * w, 0); x.lineTo(b * w, h); x.stroke(); } });
  const lift = (x, z) => { const u = x / W + .5, v = z / H + .5; return .0075 * Math.abs(((u * 2.6 + v * .7) % 1) - .5) + .005 * Math.abs(((u * 1.2 - v * 1.9 + 3) % 1) - .5) + .0022 * Math.sin(u * 21 + v * 13) + .009 * Math.pow(Math.abs(u - .46), 2); };
  const geo = (up) => { const p = new THREE.PlaneGeometry(W, H, 40, 18); p.rotateX(-PI / 2); const P = p.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, lift(P.getX(i), P.getZ(i)) - (up ? 0 : .0005)); if (!up) { const ix = p.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); } p.computeVertexNormals(); return p; };
  for (const up of [true, false]) { const m = new THREE.Mesh(geo(up), printed(c.t, .9, .1)); m.castShadow = m.receiveShadow = true; m.name = up ? 'handle' : 'back'; g.add(m); }
  return g;
}

// ── the tag ──────────────────────────────────────────────────────────────────────────────────────────────────
export function tag(ctx) {
  const g = group('tag', [0, -.378, 0]), PW = .20, PH = .11, TW = 2048, TH = 1126, HOLE = .040, DROP = .28;
  const A = 'नहीं', B = 'उड़ेगा', back = canvas(TW, TH, (x) => { x.fillStyle = '#fbf1d6'; x.fillRect(0, 0, TW, TH); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(150,110,60,${.05 + hash(i) * .09})`; x.fillRect(hash(i * 2.1) * TW, hash(i * 3.7) * TH, 2 + hash(i * 5) * 8, 2); }
    x.strokeStyle = 'rgba(90,130,200,.28)'; x.lineWidth = 4; for (let y = 470; y < TH - 60; y += 170) { x.beginPath(); x.moveTo(60, y + 210); x.lineTo(TW - 60, y + 206); x.stroke(); } });
  const c = canvas(TW, TH, () => {}), x = c.x; let size = 430; x.font = `800 ${size}px ${font()}`;
  const wide = x.measureText(A + ' ' + B).width; if (wide > 1800) size *= 1800 / wide; x.font = `800 ${size}px ${font()}`;
  const wa = x.measureText(A).width, sp = x.measureText(' ').width * 1.15, wb = x.measureText(B).width, x0 = (TW - wa - sp - wb) / 2, yc = 700;
  const word = (s, wx, w, dy, rot) => { x.save(); x.translate(wx + w / 2, yc + dy); x.rotate(rot); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(30,62,170,.45)'; x.fillText(s, 5, 6); x.fillStyle = '#1b3fae'; x.fillText(s, 0, 0); x.lineWidth = 3; x.strokeStyle = 'rgba(20,40,130,.8)'; x.strokeText(s, -2, 2); x.restore(); };
  let shown = -1; const last = { pull: null, face: null }, local = q => g.worldToLocal(Array.isArray(q) ? V(...q) : q.clone());
  const paint = k => { x.clearRect(0, 0, TW, TH); x.drawImage(back.c, 0, 0); x.font = `800 ${size}px ${font()}`; word(A, x0, wa, -8, -.028); word(B, x0 + wa + sp, wb, 10, .022);
    if (k > 0) { const ax = x0 - 55, bx = x0 + wa + 30, at = u => [lerp(ax, bx, u), yc + 30 - 75 * u + Math.sin(u * 9.4) * 20 + Math.sin(u * 27) * 6]; x.lineCap = x.lineJoin = 'round';
      for (const [lw, col, off] of [[62, '#c8141c', 0], [26, 'rgba(235,40,40,.9)', -12], [16, 'rgba(130,0,10,.55)', 20]]) { x.lineWidth = lw; x.strokeStyle = col; x.beginPath(); const n = Math.max(1, Math.round(60 * k)); for (let i = 0; i <= n; i++) { const [px, py] = at(k * i / n); i ? x.lineTo(px, py + off) : x.moveTo(px, py + off); } x.stroke(); } }
    c.t.needsUpdate = true; };
  // paper: clipped upper corners, a hole with a ring; origin of the paper group = the hole
  const hw = PW / 2, hh = PH / 2, sh = new THREE.Shape(); sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh - .024); sh.lineTo(hw - .03, hh); sh.lineTo(-hw + .03, hh); sh.lineTo(-hw, hh - .024); sh.closePath();
  const hole = new THREE.Path(); hole.absarc(0, HOLE, .0055, 0, TAU, true); sh.holes.push(hole);
  const paper = group('paper'), body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .0009, bevelEnabled: true, bevelSize: .0005, bevelThickness: .0004, bevelSegments: 2 }), mat('#e8d9b4', .9)); body.position.set(0, -HOLE, -.00045); body.castShadow = true; body.name = 'handle'; paper.add(body);
  const face = new THREE.ShapeGeometry(sh), uv = face.attributes.uv, P = face.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / PW + .5, P.getY(i) / PH + .5);
  const fm = printed(c.t, .85, .16); for (const s of [1, -1]) { const f = new THREE.Mesh(face, fm); f.position.set(0, -HOLE, s * .0011); if (s < 0) f.rotation.y = PI; paper.add(f); }
  add(paper, torus(.0085, .0022, 24), M.brass(.35), [0, 0, 0]); add(paper, torus(.009, .0011, 24), mat('#c42a20', .6), [0, .006, 0], [PI / 2 - .5, 0, 0]);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0009, 1, 6), mat('#c42a20', .7)); g.add(thread, paper); add(g, torus(.009, .0011, 24), mat('#c42a20', .6), [0, -.007, 0]);
  const set = (o = {}) => { if (o.struck !== undefined) { const k = Math.round(clamp(o.struck) * 200) / 200; if (k !== shown) paint(shown = k); }
    if (o.pull !== undefined || o.face !== undefined) { if (o.pull !== undefined) last.pull = o.pull; if (o.face !== undefined) last.face = o.face; let h = V(0, -DROP, 0), dir = V(0, -1, 0); g.updateWorldMatrix(true, false); if (last.pull) { const p = local(last.pull); if (p.lengthSq() > 1e-4) { dir = p.clone().normalize(); h = p.addScaledVector(dir, -(HOLE + PH / 2)); } }
      paper.position.copy(h); paper.quaternion.setFromUnitVectors(V(0, -1, 0), dir); if (last.face) { const e = local(last.face).sub(h).applyQuaternion(paper.quaternion.clone().invert()); paper.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(e.x, e.z))); } paper.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), .07));
      const l = h.length() || 1e-4; thread.position.copy(h).multiplyScalar(.5); thread.scale.set(1, l, 1); thread.quaternion.setFromUnitVectors(V(0, 1, 0), h.clone().normalize()); g.userData.anchors.grip = h.clone().addScaledVector(dir, HOLE + PH / 2).toArray(); g.userData.anchors.centre = h.clone().addScaledVector(dir, HOLE).toArray(); } };
  g.userData.set = set; g.userData.paper = paper; set({ struck: 0, pull: null });
  return g;
}

// ── pen, torch, remote, tape ─────────────────────────────────────────────────────────────────────────────────
export function pen(ctx) {
  const g = group('pen', [0, 0, 0]), a = group('axis'); a.position.x = -.035; a.rotation.z = -PI / 2; g.add(a); const blue = shine('#2050c0');
  add(a, cyl(.0075, .118, 24, .002), blue, [0, -.012, 0], null, .0012).name = 'handle'; add(a, cyl(.0082, .042, 24, .002), shine('#10286a'), [0, .025, 0]); add(a, torus(.0076, .0012, 24), steel(.2), [0, .002, 0], [PI / 2, 0, 0]);
  add(a, revolve([[0, 0], [.0072, 0], [.0045, .012], [.0018, .022], [0, .022]], 24), steel(.22), [0, .046, 0], null, .0009); add(a, cyl(.0011, .006, 10), mat('#14142a'), [0, .07, 0]);
  add(a, cyl(.0058, .018, 20, .002), steel(.2), [0, -.078, 0]); add(a, bbox(.0035, .058, .0022, .001), steel(.2), [0, -.044, .0098]); add(a, bbox(.0035, .007, .006, .001), steel(.2), [0, -.07, .0078]);
  return g;
}
export function torch(ctx) {
  const g = group('torch', [0, 0, 0]), a = group('axis'); a.position.z = .035; a.rotation.x = PI / 2; g.add(a); const st = steel(.24);
  add(a, cyl(.022, .14, 36, .004), st, [0, -.035, 0], null, .0022).name = 'handle'; for (let i = 0; i < 9; i++) add(a, torus(.0222, .0016, 36), steel(.38), [0, -.075 + i * .0085, 0], [PI / 2, 0, 0]);
  add(a, cyl(.0235, .016, 36), shine('#22242a'), [0, -.112, 0], null, .002); add(a, bbox(.011, .026, .009, .003), shine('#c42a20'), [0, .008, -.0235]);
  add(a, revolve([[0, 0], [.022, 0], [.024, .008], [.035, .034], [.036, .05], [.033, .056], [.030, .054], [.030, .04], [0, .022]], 36), st, [0, .033, 0], null, .0022); add(a, torus(.0325, .0032, 40), steel(.15), [0, .087, 0], [PI / 2, 0, 0]);
  const lens = new THREE.MeshBasicMaterial({ color: '#000000' }), lm = new THREE.Mesh(new THREE.CircleGeometry(.0305, 40), lens); lm.rotation.x = -PI / 2; lm.position.y = .082; a.add(lm);
  const halo = canvas(256, 256, (x) => { const r = x.createRadialGradient(128, 128, 4, 128, 128, 128); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.3, 'rgba(255,230,160,.45)'); r.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256); });
  const hm = new THREE.SpriteMaterial({ map: halo.t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), hs = new THREE.Sprite(hm); hs.position.set(0, .097, 0); hs.scale.set(.2, .2, 1); a.add(hs);
  let v = 0; const apply = k => { v = clamp(k); lens.color.setRGB(lerp(.05, 7, v), lerp(.06, 6, v), lerp(.07, 3.6, v)); hm.opacity = v * .85; hs.visible = v > .01; };
  Object.defineProperty(g.userData, 'lamp', { get: () => v, set: apply, enumerable: true }); g.userData.set = ({ lamp } = {}) => { if (lamp !== undefined) apply(lamp); }; g.userData.anchors.lens = [0, 0, .117]; apply(0);
  return g;
}
export function remote(ctx) {
  const top = group('remote', [0, 0, 0]), g = new THREE.Group(); g.position.y = -.024; top.add(g); const body = shine('#2b3350'), grey = mat('#171a22', .5), st = steel(.3);
  add(g, bbox(.20, .044, .115, .018), body, [0, .024, 0], null, .0024).name = 'handle'; add(g, bbox(.176, .006, .095, .002), shine('#3a4670'), [0, .047, 0]);
  for (const s of [-1, 1]) { add(g, bbox(.038, .05, .062, .017), grey, [s * .078, .026, -.05], [0, s * .22, 0], .002); add(g, bbox(.036, .012, .016, .004), shine('#ffd23a'), [s * .066, .036, .058]); }
  const sticks = [-1, 1].map(s => { add(g, torus(.022, .0042, 32), st, [s * .056, .050, .004], [PI / 2, 0, 0]); add(g, cyl(.018, .006, 24), grey, [s * .056, .050, .004]); const p = group('stick'); p.position.set(s * .056, .052, .004); add(p, cyl(.0038, .026, 12), st, [0, .013, 0]); add(p, cyl(.0105, .011, 24, .004), grey, [0, .03, 0], null, .0014); g.add(p); return p; });
  add(g, bbox(.042, .004, .030, .0015), mat('#0c0f14', .2), [0, .0505, -.026]); add(g, bbox(.034, .002, .022, .0008), new THREE.MeshBasicMaterial({ color: '#4fd0a0' }), [0, .0525, -.026]);
  for (const [bx, c] of [[-.016, '#e0453a'], [0, '#ffd23a'], [.016, '#f4f1e8']]) add(g, cyl(.0052, .008, 16), shine(c), [bx, .052, .030]);
  rod(g, [.03, .036, .052], [.042, .045, .075], .0065, grey); rod(g, [.042, .045, .075], [.072, .085, .15], .0036, st); add(g, cyl(.0065, .018, 14), grey, [.072, .085, .15], [PI / 2 - .5, 0, -.3]);
  const set = ({ l, r } = {}) => [l, r].forEach((v, i) => { if (v) { sticks[i].rotation.z = -v[0] * .38; sticks[i].rotation.x = v[1] * .38; } }); top.userData.set = set;
  return top;
}
export function tape(ctx) {
  const top = group('tape', [.048, 0, 0]), g = new THREE.Group(), blue = shine('#1668d8', .34); g.position.y = -.024; top.add(g);
  add(g, revolve([[.033, .003], [.056, .003], [.061, .008], [.061, .040], [.056, .045], [.033, .045], [.033, .003]], 56, true), blue, [0, 0, 0], null, .002).name = 'handle';
  add(g, revolve([[.028, 0], [.034, 0], [.034, .048], [.028, .048], [.028, 0]], 48), mat('#c99a62', .85)); for (const r of [.041, .049, .056]) add(g, torus(r, .0006, 56), shine('#4a90ee', .25), [0, .0452, 0], [PI / 2, 0, 0]);
  add(g, bbox(.05, .040, .0016, .0006), blue, [.022, .024, .0615], [0, .09, 0]);
  return top;
}

// ── tea, samosa, pot ─────────────────────────────────────────────────────────────────────────────────────────
export async function teaGlass(ctx) {
  const g = group('tea glass', [0, .07, 0]), K = await wardTea(ctx, { level: .78, scale: 1.5 }); g.add(K.group); const first = K.group.getObjectByName('glass'); if (first) first.name = 'handle';
  const p = canvas(128, 128, (x) => { for (const [a, b, r] of [[64, 70, 44], [50, 50, 30], [78, 42, 26]]) { const q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); } });
  const puffs = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.t, transparent: true, depthWrite: false, color: '#fff7ec', rotation: i * 1.7 })); s.name = 'steam'; g.add(s); return s; });
  const set = ({ t = 0 } = {}) => puffs.forEach((s, i) => { const u = (((t * .42 + i / 7) % 1) + 1) % 1; s.position.set(Math.sin(u * 6 + i * 2.1 + t * .6) * .016 * u, .12 + u * .15, Math.cos(u * 5 + i) * .008 * u); const k = .026 + u * .055; s.scale.set(k, k * 1.35, 1); s.material.opacity = .42 * Math.sin(PI * u) * (1 - .4 * u); });
  set(); g.userData.set = set;
  return g;
}
export function samosa(ctx) {
  const g = group('samosa plate', [.13, .012, 0]), K = samosaPlate(ctx); K.set({ left: 3 }); g.add(K.group); let n = 0; K.group.traverse(o => { if (o.isMesh && !n++) o.name = 'handle'; });
  g.userData.set = ({ left } = {}) => { if (left !== undefined) K.set({ left }); };
  return g;
}
export function pot(ctx) {
  const top = group('steel pot', [0, 0, 0]), g = new THREE.Group(), st = steel(.26); g.position.y = -.455; top.add(g);
  add(g, revolve([[0, 0], [.14, 0], [.178, .012], [.205, .06], [.21, .14], [.196, .22], [.168, .262], [.166, .278], [.186, .290], [.190, .299], [.178, .303], [.158, .292], [.156, .262], [.182, .21], [.194, .13], [.19, .065], [.163, .026], [0, .02]], 56, true), st, [0, 0, 0], null, .004);
  for (const y of [.075, .2]) add(g, torus(y > .1 ? .204 : .2085, .0025, 64), steel(.15), [0, y, 0], [PI / 2, 0, 0]);
  add(g, revolve([[0, .02], [.162, .026], [.18, .07], [.183, .235], [0, .235]], 48), mat('#d9a02a', .45));
  for (const s of [-1, 1]) add(g, torus(.02, .0065, 20), st, [s * .198, .25, 0], [0, PI / 2, 0]);
  const bail = group('bail'); bail.position.y = .25; add(bail, torus(.205, .0075, 48, PI), st, [0, 0, 0], null, .002); add(bail, cyl(.019, .11, 24, .006), M.timber('#8a5a30'), [0, .205, 0], [0, 0, PI / 2], .002).name = 'handle'; g.add(bail);
  top.userData.set = ({ bail: a } = {}) => { if (a !== undefined) { bail.rotation.x = a; g.position.set(0, -.25 - Math.cos(a) * .205, -Math.sin(a) * .205); } };   // the grip stays at the origin while the pot turns under the bail
  top.userData.anchors.foot = [0, -.455, 0];
  return top;
}

// ── the crowd ────────────────────────────────────────────────────────────────────────────────────────────────
// crowd(ctx, R6, CAST_IN, list): list = [{ at: [x, y, z], yaw?, seed?, kind?: 'boy'|'girl', out?: seconds, visible?: t => bool }]. Gallery people (at[1] > .5) look to +Z with their hands on the
// railing (.44 m in front of them), yard people look to -Z. draw(t, state): state(t, i) = { k: 0..1 cheer, hold: 0..1 breath held, look: [x, y, z] } (a bare number = k). With `out` a person is
// not there before that second and steps from z -1.3 to at[2] in .5 s. Everything is a pure function of t.
const BOYS = [['check', '#3566c4', '#f4efe2', 'short', 'almond'], ['tee', '#1f9e9a', '#2b3a66', 'curly', 'brown'], ['kurta', '#e9e2f2', '#5a4a8a', 'parted', 'wheat'], ['tee', '#8a4fb0', '#33415c', 'swept', 'deep'], ['hoodie', '#d9517e', '#3d4a68', 'buzz', 'brown'], ['check', '#4a5ac0', '#e8d9b0', 'wild', 'wheat'], ['tee', '#f4f1e8', '#3a5f9a', 'short', 'almond']];
const GIRLS = [['kurti', '#d9517e', '#ffd86a', 'longhair', 'wheat'], ['kurti', '#2f7fd0', '#f4f1e8', 'bob', 'almond'], ['tee', '#b06ad0', '#3a4266', 'pixie', 'brown'], ['kurti', '#1f9e9a', '#f2b8cc', 'bun', 'brown'], ['hoodie', '#7ab8e8', '#44506e', 'longhair', 'wheat'], ['kurti', '#3a86a8', '#f0e2c0', 'bob', 'deep'], ['kurti', '#6a5ad0', '#8ad0c0', 'pixie', 'almond']];
function costume(style, col, two) {
  return B => {
    B.band(0, 1, col);
    if (style === 'check') { for (let p = -3.14; p < 3.1; p += .34) B.vline(p, .2, .97, .028, 'rgba(10,10,40,.32)'); for (let v = .26; v < .96; v += .11) B.hline(v, .024, 'rgba(10,10,40,.3)'); B.vline(0, .2, .96, .012, two); }
    if (style === 'tee') { B.band(.56, .66, two); B.hline(.56, .008, OUT); B.hline(.66, .008, OUT); B.curve([[-.45, .97], [0, .9], [.45, .97]], .02, two); }
    if (style === 'kurta') { B.vline(0, .5, .97, .016, two); for (const v of [.62, .74, .86]) B.spot(.08, v, c => { c.beginPath(); c.arc(0, 0, .012, 0, TAU); c.fillStyle = two; c.fill(); }); B.hline(.24, .012, two); }
    if (style === 'hoodie') { B.poly([[-.62, .24], [.62, .24], [.45, .46], [-.45, .46]], 'rgba(0,0,0,.14)', OUT, .008); for (const s of [-1, 1]) B.curve([[s * .14, .92], [s * .18, .76], [s * .13, .62]], .014, '#f7f3ea'); B.curve([[-.6, .99], [0, .84], [.6, .99]], .05, two); }
    if (style === 'kurti') { B.hline(.2, .03, two); B.hline(.25, .008, two); B.curve([[-.3, .97], [0, .86], [.3, .97]], .018, two); B.poly([[-1.25, .99], [-.75, .99], [.75, .36], [.45, .26]], two, OUT, .009); B.vline(PI, .5, .97, .09, two); }
    if (style !== 'kurti') { B.band(0, .2, two === '#f4f1e8' || style === 'tee' || style === 'hoodie' ? two : '#3a5f9a'); B.hline(.2, .009, OUT); B.vline(0, 0, .2, .01, 'rgba(0,0,0,.45)'); }
  };
}
const HAIR = [['#1d181c', '#584c55'], ['#2a1a14', '#6a4a3a'], ['#151320', '#4a4660']];
export function defOf(girl, n, seed) {
  const L = girl ? GIRLS : BOYS, [style, col, two, hair, skin] = Array.isArray(n) ? n : L[n % L.length], [h, hl] = HAIR[seed % 3], tone = TONE[skin];
  const tie = two, extra = girl && hair === 'longhair' ? braid(h, hl, tie) : null;
  const H = hairDo(hair, h, hl, extra ? { extra } : {}), back = Hd => { if (Hd.back > .5) Hd.frame(c => { c.beginPath(); c.arc(0, 0, .96, 0, TAU); c.fillStyle = h; c.fill(); }); };
  const def = { name: (girl ? 'hostel_girl_' : 'hostel_boy_') + seed, from: 'kid', casual: 1, base: col, brow: h, browMin: 1, legCol: girl ? '#2e2a48' : '#26406c', hairCol: h,
    hair: Hd => { back(Hd); H.hair(Hd); }, hairTop: H.hairTop, G: { ...(seed % 2 ? G_MID : G_SLIM) }, bodyW: 1.18 + (seed % 3) * .07, top: .85, flare: girl ? 1.12 : 1.02,
    face(c) { for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * .52, -.32, .13, .075, 0, 0, TAU); c.fillStyle = tone.blush; c.fill(); } }, costume: costume(style, col, two), boot: SNEAK,
    EX: { calm: { open: .72, browA: 1, smile: .5, mw: .15 }, smile: { open: .7, browA: 1, smile: 1, mw: .21 } } };
  return inTone(def, tone, style === 'kurti' ? two : col, .05);
}
export function crowd(ctx, R6, CAST_IN, list) {
  let nb = 0, ng = 0;
  const figs = list.map((e, i) => { const seed = e.seed ?? i + 1, girl = e.kind ? /girl/.test(e.kind) : i % 3 === 1, def = CAST_IN[e.kind] || defOf(girl, girl ? ng++ : nb++, seed), at = V(...e.at), high = at.y > .5;
    const p = R6.make(ctx, def, { maxPx: high ? 1700 : 2400, cast: !high }); return { i, e, seed, def, p, G: p.G, at, high, yaw: e.yaw ?? (high ? PI / 2 : -PI / 2) }; });
  const visible = (i, t) => { const e = figs[i].e; return e.visible ? !!e.visible(t) : e.out === undefined || t >= e.out; };
  const read = (state, t, i) => { const s = state ? state(t, i) : 0; return typeof s === 'number' ? { k: s, hold: 0 } : s || { k: 0, hold: 0 }; };
  function pose(f, t, state, show) {
    const { i, seed, G, at, yaw } = f, lag = hash(seed * 3.1) * .16; let k = 0, h = 0; for (const d of [0, .06, .12, .18]) { const s = read(state, t - lag - d, i); k += clamp(s.k || 0) / 4; h += clamp(s.hold || 0) / 4; }
    k = sst(k); h = sst(h) * (1 - k); const look = read(state, t - lag * .5, i).look;
    const u = f.e.out === undefined || !f.high ? 1 : clamp((t - f.e.out) / .5), F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V(F.z, 0, -F.x), pos = V(at.x, at.y, lerp(-1.3, at.z, sst(u)));
    const S = R6.stand(G, pos, yaw, t, { seed }); S.on = show && visible(i, t);
    if (u < 1) for (const [s, q] of [['L', 0], ['R', .5]]) { const a = Math.max(0, Math.sin((u * 1.5 + q) * TAU)); S.feet[s].lift = a * .05; S.feet[s].p.y += a * .05; }
    const rail = f.high && u >= 1, rest = s => { const sg = s === 'L' ? 1 : -1; return rail ? { p: V(at.x, at.y + .99, at.z + .41).addScaledVector(Lv, sg * .19), kind: 'fist' } : { a: [.07, .17, -1.05] }; };
    const w = t * TAU, ph = hash(seed * 7.7), mode = seed % 4, v = seed % 3;
    const up = sg => { const o = Math.sin(w * 1.5 + ph * 6 + sg) * .22;
      if (mode === 1) return sg < 0 ? { head: [.45, .95, 1.9 + .7 * Math.sin(w * 2.1 + ph * 6)], kind: 'fist' } : { head: [.3, 1.5 + o, 1.2], kind: 'open', palmB: [1, 0, 0] };
      if (mode === 3) return { head: [.9, .28 + .42 * Math.abs(Math.sin(w * 1.6 + ph * 3)), 1.75], kind: 'open', palmB: [0, -1, 0], dirB: [0, 0, 1] };
      return { head: [.2, 1.3 + o, 2.35], kind: 'open', palmB: [1, 0, .1], poleB: [-.2, 1, -.2], dirB: [0, .15, 1] }; };
    const held = sg => v === 0 ? { head: [.05, .82, .82], kind: 'open', poleB: [0, 1, 0] } : v === 1 ? { head: [1.02, .34, -.62], kind: 'open', palmB: [0, -1, 0], dirB: [.2, -.2, 1] } : { chest: [.24, .035, -.14], kind: 'fist' };
    S.hands = {}; for (const [s, sg] of [['L', 1], ['R', -1]]) { let H = rest(s); if (h > .001) H = { mix: [H, held(sg), h] }; if (k > .001) H = { mix: [H, up(sg), k] }; S.hands[s] = H; }
    const hop = k * Math.abs(Math.sin(w * (1.35 + ph * .3) + ph * 6)); S.bob = (S.bob || 0) + hop * (mode === 2 ? .085 : .045) + h * Math.sin(w * 1.1 + ph * 6) * .006; S.lean = lerp(S.lean || 0, .11, h) - k * .06; S.roll = (S.roll || 0) + k * Math.sin(w * .8 + ph * 6) * .05;
    S.head = { ...S.head, pitch: (S.head?.pitch || 0) + k * .14 }; if (look) S.lookAt = look;
    const EX = f.def.EX || {}, calm = R6.expr(EX[(state && seed % 2) ? 'smile' : 'calm'] || 'smile'), gasp = R6.expr({ wide: .85, browA: 1, browY: .14, browTilt: -.3, smile: .12, mopen: .42, mw: .11 }), joy = R6.expr('laugh');
    S.E = R6.mixE(R6.mixE(calm, gasp, h), joy, clamp(k * 1.4)); S.E.blink = k > .4 ? 0 : R6.blink(t, seed * 1.7); if (k > .4) S.E.mopen = .75 + .25 * Math.sin(w * 2.3 + ph * 6);
    return S;
  }
  return { figs, visible, draw(t, state, show = true) { for (const f of figs) { const S = pose(f, t, state, show); f.p.draw(S, { t }); } return this; } };
}

// ── demo: t 0 cart, scale, pot · 1 the held things · 2 the tag (struck by the fraction) · 3 lamp and steam · 4 the crowd (cheer by the fraction) · 5 the crowd holding its breath, then coming out
export async function demo(ctx) {
  const R6 = await import('./cast/figure.js'), { CAST_IN } = await import('./cast/cast_in.js'), SK = ctx.dry || await import('./world/skies.js');
  const sky = await SK.build(ctx, { preset: 'city_day' }), st = sky.stateOf('city_day'); sky.bake('city_day'); ctx.setState(st, false, true); sky.set('city_day'); ctx.scene.add(new THREE.HemisphereLight('#ffe9cc', '#b89a78', 1.3));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#8f8d8a', .95)); floor.rotation.x = -PI / 2; floor.position.y = -.002; floor.receiveShadow = true; ctx.scene.add(floor);
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; ctx.scene.add(o); return o; };
  put(scrapCart(ctx), -1.15, 0, 0, .28); put(handScale(ctx), .45, 1.45, .3, .15); rod(ctx.scene, [.45, 0, -.1], [.45, 1.52, -.1], .025, M.iron(.5)); rod(ctx.scene, [.45, 1.52, -.1], [.45, 1.497, .3], .012, M.iron(.5)); put(pot(ctx), 1.3, .455, .35);
  // held things on a table
  const T = 20; add(ctx.scene, bbox(1.0, .05, .9, .01), M.timber('#9a6a3c'), [T, .5, 0]);
  put(note(ctx), T - .13, .526, -.19, .3); put(pen(ctx), T + .1, .534, -.2, .5); put(torch(ctx), T - .16, .562, -.01, .9); put(remote(ctx), T + .11, .55, .0, PI + .25); put(tape(ctx), T - .17, .55, .2);
  const tea = put(await teaGlass(ctx), T - .02, .526, .19), plate = put(samosa(ctx), T + .2, .526, .24);
  const G = put(tag(ctx), 40, 1.5, 0), G2 = put(tag(ctx), 40.28, 1.5, -.05, PI - .25);
  const tl = put(torch(ctx), 60, .537, 0, -.6), t2 = put(await teaGlass(ctx), 60.17, .5, .03); add(ctx.scene, bbox(.8, .05, .5, .01), mat('#2a2830'), [60.05, .475, 0]); add(ctx.scene, bbox(.9, .7, .03, .01), mat('#232a44'), [60.05, .8, -.3]);
  const spots = [[-1.9, 0], [-.95, 0], [0, 0], [.95, 0], [1.9, 0], [-1.45, -1], [-.45, -1], [.55, -1], [1.5, -1], [-1.9, -2], [-.9, -2], [.1, -2], [1.05, -2], [2.0, -2]], rows = spots.map(([x, z], i) => ({ at: [80 + x, -z * .55, z], yaw: PI / 2, seed: i + 1, kind: i % 3 === 1 ? 'girl' : 'boy' }));
  for (const [z, y] of [[-1, .55], [-2, 1.1]]) add(ctx.scene, bbox(5, y, .7, .02), mat('#7a7874'), [80, y / 2, z - .1]);
  const CR = crowd(ctx, R6, CAST_IN, rows.map((e, i) => ({ ...e, out: undefined })));
  const out = crowd(ctx, R6, CAST_IN, [0, 1, 2, 3].map(i => ({ at: [100 - 1.2 + i * .8, 0, -.42], seed: i + 3, out: 5.6 + i * .1, kind: i % 2 ? 'girl' : 'boy' }))); add(ctx.scene, bbox(4, .06, .08, .02), mat('#1f6f6c'), [100, .98, .02]);
  const VIEW = [[[.3, 1.9, 4.3], [-.2, .85, 0], 40, 0, 4], [[T, 1.5, .95], [T, .53, .02], 34, T, .8], [[40.11, 1.19, .75], [40.11, 1.17, 0], 33, 40, 1], [[60.3, .78, .75], [60.08, .6, 0], 30, 60, 1], [[80, 2.3, 6.6], [80, 1.25, -.8], 42, 80, 5], [[80.3, 1.6, 3.0], [80, 1.05, -.6], 44, 80, 3]];
  return { dur: 6, update(t) { const i = Math.min(5, Math.floor(t + 1e-6)), u = clamp(t - i), v = VIEW[i];
    ctx.setShadow?.({ cx: v[3], cz: 0, half: v[4], dist: 60 }); ctx.sun.position.set(v[3] - 6, 14, 10); ctx.sun.target?.position.set(v[3], 0, 0); ctx.setCam(v[0], v[1], v[2]); ctx.setFocus?.(3, { max: 0 });
    for (const q of [G, G2]) q.userData.set({ struck: clamp(u * 1.15), pull: null, face: null }); tea.userData.set({ t }); t2.userData.set({ t }); tl.userData.lamp = u;
    const k = i === 4 ? sst(u * 1.3 - .1) : 0, h = i === 5 ? sst(u * 3) : i === 4 ? sst(1 - Math.abs(u - .35) * 4) : 0;
    CR.draw(t, () => ({ k, hold: h })); out.draw(i === 5 ? 5 + u : t, () => ({ k: 0, hold: 0 }));
  } };
}
