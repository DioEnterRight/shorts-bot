// props/gpo_mailbag.js (Cons & Coins, on the Segment Zero engine): a 1960s British GENERAL POST OFFICE MAIL BAG: off-white canvas, a gathered neck tied
// with cord, a lead seal and a brass label tag on the tie, side seams, 'GPO' stencilled on both faces, and the packets inside it. The bags of the 1963
// Glasgow–Euston TPO robbery (120 bags of banknotes passed up the bank). Built to sz/ours/MODEL_STANDARD.md: the mouth opens by its shape (set({ mouth })),
// the cloth is drawn on both sides and the packets are really in there.
// Hand-held hero prop: built at 1.3× real size (SZ rule: held props 1.3-1.5×); real size [A] about 0.64 m to the ruffle, 0.45 m wide, 0.35 m deep.
// Units: metres, Y up. Origin = the centre of the bottom (it stands on its origin); the 'GPO' faces are ±Z.
// Grip: lib/staging.js track grip 'neck': the far hand closes round the gathered neck (the part named 'handle', under 7 cm thick, so the fist shows from any
// camera), the camera-side hand lies on the belly: a full sack is carried like that. grips lists both places.
//   const B = build(ctx, { scale = 1.3, seed = 1, text = 'GPO', mouth = 0 }) → { group, set({ mouth: 0 tied … 1 open, label: 0 … 1 (the brass label lifted to be read) }), grips, opens, sections, fixed, drawn, walk, dims }
// demo(ctx): ?m=props/gpo_mailbag — world/showcase.js sheet (studio light): front, three-quarter, side, back; then the neck, the mouth half open, open.
// What moves and how (opens): the neck is let out of its cord and spread open, the label swings on its cord: 'A' = assumed, as with any tied canvas bag; the lead seal is crimped
// on and only breaks (historydetector.com on GPO lead bag seals, read 2026-12-15), so it does not move by itself.
// Library tags, size, poly count and proof: sz/ours/models/INDEX.json.
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
const { THREE, G } = M;
const PI = Math.PI, lerp = (a, b, u) => a + (b - a) * u;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function canvasTex(text) {   // canvas weave, dirt at the bottom, two seams, the stencil on both faces (u .25 and .75)
  const cv = Lt.canvas(1024, 512), c = cv.getContext('2d'); c.fillStyle = '#d8cfb6'; c.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 4) { c.fillStyle = `rgba(110,96,70,${.03 + hash(y) * .04})`; c.fillRect(0, y, 1024, 1.5); }
  for (let x = 0; x < 1024; x += 4) { c.fillStyle = `rgba(255,250,235,${.05 + hash(x + 7) * .06})`; c.fillRect(x, 0, 1.5, 512); }
  for (let i = 0; i < 700; i++) { c.fillStyle = hash(i) < .5 ? 'rgba(80,66,44,.12)' : 'rgba(255,248,228,.1)'; c.fillRect(hash(i * 3.1) * 1024, hash(i * 7.7) * 512, 2 + hash(i * 1.3) * 6, 1.5); }
  const gr = c.createLinearGradient(0, 512, 0, 0); gr.addColorStop(0, 'rgba(70,55,35,.45)'); gr.addColorStop(.25, 'rgba(70,55,35,0)'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 512);
  c.strokeStyle = 'rgba(90,76,52,.32)'; c.lineWidth = 3; c.setLineDash([10, 8]); for (const x of [4, 512]) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x, 500); c.stroke(); }
  c.setLineDash([]); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 96px Arial, Helvetica, sans-serif';
  if (text) for (const x of [256, 768]) { c.fillStyle = 'rgba(28,28,30,.82)'; c.fillText(text, x, 250); for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(216,207,182,${.06 + hash(i + 5) * .1})`; c.fillRect(x - 115 + hash(i + x) * 200, 200 + hash(i * 2 + x) * 100, 18 + hash(i * 3 + x) * 30, 1.5); } }   // the ink a little thinner along the weave: no dots
  return Lt.tex(cv, { repeat: true });
}

// the cloth as one profile [radius, height] (real metres), tied and open; row 8 of 12 is the tie: below it the body, above it the gathered neck
const TIED = [[.02, 0], [.17, .006], [.212, .05], [.216, .15], [.207, .29], [.168, .375], [.105, .425], [.045, .448], [.0262, .468], [.0245, .52], [.0262, .572], [.044, .604], [.062, .636]];
const OPEN = [[.02, 0], [.17, .006], [.212, .05], [.216, .15], [.212, .28], [.2, .36], [.19, .42], [.183, .46], [.178, .49], [.174, .52], [.176, .548], [.19, .556], [.2, .532]];   // the rim turned over, as a sack is held open
const TIE = 8, ROWS = 60, SEG = 48, DEEP = .81, NECK = [.475, .57];   // NECK = the height of the part a hand closes round
const smooth = (P, u) => { const x = Math.min(P.length - 1.0001, Math.max(0, u * (P.length - 1))), i = Math.floor(x), f = x - i, g = k => P[Math.max(0, Math.min(P.length - 1, k))];   // Catmull-Rom through the points
  return [0, 1].map(c => { const a = g(i - 1)[c], b = g(i)[c], d = g(i + 1)[c], e = g(i + 2)[c]; return .5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f); }); };

export function build(ctx, { scale = 1.3, seed = 1, text = 'GPO', mouth = 0 } = {}) {
  const group = new THREE.Group(); group.name = 'mail bag';
  const inner = new THREE.Group(); inner.scale.setScalar(scale); group.add(inner);
  const mk = t => new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: .2, roughness: .94, metalness: 0, envMapIntensity: .5, side: THREE.DoubleSide });
  const cloth = mk(canvasTex(text)), neckCloth = mk(canvasTex(''));   // the neck: the same canvas without the stencil
  // ── the cloth: two meshes of one surface (body up to the tie, neck above it, the part named 'handle'); set({ mouth }) bends both from tied to open ──
  const mouthG = new THREE.Group(); mouthG.name = 'mail bag mouth'; inner.add(mouthG);
  const R0 = Math.round(ROWS * TIE / 12), W = SEG + 1;
  const sheet = (r0, r1, mat, name) => { const n = r1 - r0 + 1, g = new THREE.BufferGeometry(), uv = [], ix = [];
    for (let r = 0; r < n; r++) for (let k = 0; k < W; k++) uv.push(1 - k / SEG, (r0 + r) / R0);
    for (let r = 0; r < n - 1; r++) for (let k = 0; k < SEG; k++) { const a = r * W + k, b = a + W; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * W * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * W * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; mouthG.add(m); return { m, g, r0, n }; };
  const parts = [sheet(0, R0, cloth, 'mail bag body'), sheet(R0, ROWS, neckCloth, 'handle')];
  // the inside face of the body is plain canvas: the same surface seen from within (drawn with the outside's texture, the stencil read through it, mirrored)
  cloth.side = THREE.FrontSide; const innerCloth = mk(canvasTex('')); innerCloth.side = THREE.BackSide; innerCloth.color.set('#d9d0bd');
  const lining = new THREE.Mesh(parts[0].g, innerCloth); lining.name = 'mail bag lining'; lining.receiveShadow = true; mouthG.add(lining);
  // a point of the cloth: row u 0-1 bottom to rim, a = angle (a = 90° is +Z, the stencil), k = how open
  const at = (u, a, k) => { const [rT, yT] = smooth(TIED, u), [rO, yO] = smooth(OPEN, u), r = lerp(rT, rO, k), y = lerp(yT, yO, k), up = Math.max(0, u * 12 - 5.2);
    const full = Math.max(0, 1 - Math.max(0, u * 12 - 4.6) / 1.6), g = Math.min(1, up / 2);   // g: how gathered the cloth is there
    const lump = 1 + full * (.045 * Math.sin(a * 4 + y * 19 + seed) * Math.sin(y * 13 + a * 3) + .02 * Math.sin(a * 9 + y * 27));
    const pleat = 1 + (1 - k) * g * (.075 * Math.sin(a * 9) + .03 * Math.sin(a * 23)) + k * g * .022 * Math.sin(a * 5 + seed), sag = 1 + .05 * Math.max(0, .3 - y) / .3 * Math.cos(a - seed);
    const deep = lerp(lerp(DEEP, 1, g), .84, k * g), q = r * lump * pleat * sag;
    return [Math.cos(a) * q, y + (u > .9 ? .006 * Math.sin(a * 7 + 1) * (u - .9) * 10 : 0) + (u < .1 ? -.004 * Math.sin(a * 2 + seed) * u * 10 : 0), Math.sin(a) * q * deep]; };
  const shape = k => { const d = 1e-3; for (const { g, r0, n } of parts) { const P = g.attributes.position, N = g.attributes.normal;
      for (let r = 0; r < n; r++) { const u = (r0 + r) / ROWS; for (let j = 0; j < W; j++) { const a = (j % SEG) / SEG * PI * 2, i = r * W + j, p = at(u, a, k), pa = at(u, a + d, k), p0 = at(Math.max(0, u - d), a, k), p1 = at(Math.min(1, u + d), a, k);
          P.setXYZ(i, p[0], p[1], p[2]); const t = [pa[0] - p[0], pa[1] - p[1], pa[2] - p[2]], v = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];   // outward normal = up the cloth × round it
          const nx = v[1] * t[2] - v[2] * t[1], ny = v[2] * t[0] - v[0] * t[2], nz = v[0] * t[1] - v[1] * t[0], l = Math.hypot(nx, ny, nz) || 1; if (u < .02) N.setXYZ(i, 0, -1, 0); else N.setXYZ(i, nx / l, ny / l, nz / l); } }
      P.needsUpdate = N.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); if (g.boundsTree) g.boundsTree.refit(); } };
  // the gathered folds that fill the tied neck (looking down the ruffle there is cloth, not a tube into the bag); they open out with the first pull on the cord
  const folds = new THREE.Mesh(new THREE.SphereGeometry(1, SEG, 6, 0, PI * 2, 0, PI / 2), Object.assign(M.paint('#a99a78', { rough: 1, coat: 0 }).clone(), { side: THREE.DoubleSide })); folds.name = 'neck folds'; inner.add(folds);
  { const P = folds.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = Math.hypot(x, z), p = at(.82, Math.atan2(z, x), 0); P.setXYZ(i, p[0] * s, .566 + y * .009, p[2] * s); } folds.geometry.computeVertexNormals(); }   // its rim is the neck's own line, pleat for pleat
  // ── inside: bundles of registered packets, standing in the bag; all of them below the tied shoulders, so nothing is hidden to shut it ──
  const paper = ['#e9e2cf', '#b98d56', '#dcd3bb', '#c49a63', '#efe9da', '#a97f4b', '#e2d8c0'], string = M.paint('#7a5a34', { rough: .9, coat: 0 }), wax = M.paint('#8f2418', { rough: .4, coat: .4 });
  const bed = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, PI * 2, 0, PI / 2).scale(.185, .05, .14).translate(0, .2, 0), M.paint('#b79a6a', { rough: .95, coat: 0 })); bed.name = 'packets below'; inner.add(bed);
  const names = ['packets below']; [[-.1, .0, .07, .1, .13, .2], [-.02, .052, .075, .065, .15, -.15], [-.02, -.048, .085, .06, .145, .1], [.072, .035, .075, .075, .135, .35], [.065, -.05, .07, .06, .125, -.3], [.128, -.004, .04, .07, .1, .05]].forEach(([x, z, w, d, h, r], i) => {
    const g = new THREE.Group(); g.name = `packet ${i + 1}`; names.push(g.name); g.position.set(x, .3, z); g.rotation.set(.1 * (hash(i) - .5), r, .16 * (hash(i + 5) - .5));
    const b = new THREE.Mesh(G.rbox(w, h, d, .004), M.paint(paper[i % paper.length], { rough: .9, coat: 0 })); b.castShadow = b.receiveShadow = true; g.add(b);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + .003, h + .003, .004), string), new THREE.Mesh(new THREE.BoxGeometry(.004, h + .003, d + .003), string)); if (i % 2) g.add(new THREE.Mesh(new THREE.CylinderGeometry(.009, .01, .004, 12).translate(0, h / 2 + .003, 0), wax)); inner.add(g); });
  // ── the tie: two turns of cord, a knot, the lead seal and a brass label tag on their cord ends; the cord runs wide with the mouth, the labels hang from it ──
  const cord = M.paint('#8c7a58', { rough: .9, coat: 0 }), lead = new THREE.MeshStandardMaterial({ color: '#6f7377', metalness: .7, roughness: .45 }), brass = new THREE.MeshStandardMaterial({ color: '#86713f', metalness: .9, roughness: .72, envMapIntensity: .8 });   // worn brass, not new gold
  const turns = [0, 1].map(i => { const t = new THREE.Mesh(new THREE.BufferGeometry(), cord); t.name = `tie cord ${i + 1}`; t.castShadow = true; inner.add(t); return t; });
  const hang = new THREE.Group(); hang.name = 'tie labels'; hang.userData.szFixed = true; inner.add(hang); const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; hang.add(m); return m; };
  put(new THREE.SphereGeometry(.012, 12, 8), cord); put(G.tube([[0, 0, .004], [.011, -.03, .006], [.014, -.062, .006]], .0035, 6), cord); put(G.tube([[0, 0, .004], [-.014, -.02, .006], [-.02, -.036, .006]], .0035, 6), cord);
  // the lead seal at its real 18 mm (times the model's scale): a square pellet crimped on the cord, a line pressed in across each face
  put(G.rbox(.018, .018, .0075, .0025).translate(.014, -.068, .006), lead).name = 'lead seal'; put(G.merge([1, -1].map(q => new THREE.BoxGeometry(.012, .0016, .0005).translate(.014, -.069, .006 + q * .0038))), M.paint('#45494d', { rough: .8, coat: 0 })).name = 'lead seal crimp';
  // the brass label: it hangs from its cord by a ring and swings up to be read, both sides stamped
  const label = new THREE.Group(); label.name = 'brass label'; label.position.set(-.02, -.034, .006); label.rotation.set(0, 0, -.18); hang.add(label); { const m = (geo, mat, n) => { const q = new THREE.Mesh(geo, mat); q.name = n; q.castShadow = true; label.add(q); return q; }, stamp = M.paint('#3a3018', { rough: .8, coat: 0 });
    m(G.rbox(.044, .062, .003, .004).translate(0, -.037, 0), brass, 'brass label plate'); m(new THREE.TorusGeometry(.005, .0012, 6, 16).translate(0, -.004, 0), brass, 'brass label ring'); for (const s of [1, -1]) m(G.merge([.012, .0, -.012].map((y, i) => new THREE.BoxGeometry([.026, .032, .02][i], .0035, .0006).translate(0, -.037 + y, s * .0016))), stamp, `label stamping ${s > 0 ? 'front' : 'back'}`); }
  const st = { mouth: -1, label: 0 };
  const set = (p = {}) => { if (p.mouth != null) { const k = Math.max(0, Math.min(1, p.mouth)); if (k !== st.mouth) { st.mouth = k; shape(k); const f = Math.max(1e-4, 1 - k * 7); folds.scale.set(f, 1, f);
      turns.forEach((t, i) => { const u = (TIE - .25 + i * .42) / 12, pts = []; for (let j = 0; j < 28; j++) { const a = j / 28 * PI * 2, [x, y, z] = at(u, a, k), l = Math.hypot(x, z), f = (l + .0035) / l; pts.push(new THREE.Vector3(x * f, y + k * .012 * Math.sin(a * 2 + i * 2), z * f)); }
        t.geometry.dispose(); t.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 56, .0048, 6, true); });
      const [, y, z] = at((TIE - .1) / 12, PI / 2, k), [, y2, z2] = at((TIE - 2.3) / 12, PI / 2, k); hang.position.set(0, y, z + .009); hang.rotation.x = -Math.atan2(z2 - z, y - y2); } }
    if (p.label != null) { st.label = Math.max(0, Math.min(1, p.label)); label.rotation.x = -1.75 * st.label; }
    return api; };
  const S3 = (x, y, z) => [x * scale, y * scale, z * scale], api = { group, set, state: st, dims: { H: .64 * scale, W: .46 * scale, D: .36 * scale, neck: { y0: NECK[0] * scale, y1: NECK[1] * scale }, belly: .23 * scale },
    opens: [{ name: 'mouth', part: 'mail bag mouth', kind: 'soft', outline: [S3(-.12, .535, -.1), S3(.12, .535, -.1), S3(.12, .535, .1), S3(-.12, .535, .1)], eye: S3(0, 1.35, .28), inside: names, motion: 'gather', limits: { m: [.08, .26] }, source: 'A', set: k => set({ mouth: k }) }, { name: 'brass label', part: 'brass label', kind: 'turn', at: 'end', axis: [1, 0, 0], min: 80, seal: ['tie labels'], motion: 'flap', limits: { deg: [0, 100.3] }, source: 'A', set: k => set({ label: k }) }],
    sections: [{ name: 'inside the bag', box: [S3(-.2, .01, -.16), S3(.2, .46, .16)], eye: S3(0, .4, 0), parts: [...names, 'mail bag lining', 'neck folds'] }], fixed: {}, drawn: {},
    // the full-model walk (lib/walk.js): to the label on its cord, then over the mouth as it opens and down towards the packets
    walk: { for: 1.2, legs: [{ name: 'label, mouth, inside', keys: [[0, .42, 1.02, 1.0, 0, .34, 0, 34], [1.4, .2, .94, .58, 0, .48, .06, 30], [2.6, .1, .96, .5, 0, .48, .05, 32], [4.0, .02, 1.05, .46, 0, .48, 0, 36], [5.6, 0, 1.12, .24, 0, .36, 0, 38], [7.4, .03, .92, .13, 0, .24, -.01, 46]].map(k => [k[0], ...S3(k[1], k[2], k[3]), ...S3(k[4], k[5], k[6]), k[7]]) }],
      at: { 'brass label': 1.2, mouth: 3.0 } },
    grips: [{ kind: 'neck', name: 'neck', part: 'handle', at: S3(0, (NECK[0] + NECK[1]) / 2, 0), note: 'the gathered neck above the tie: the hand away from the camera closes round it (lib/staging.js track grip "neck")' },
      { kind: 'neck', name: 'belly', part: 'mail bag body', at: S3(0, .23, .17), note: 'the belly: the camera-side hand lies on it, toward the holder, and takes the weight' }] };
  return set({ mouth, label: 0 });
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const B = build(ctx); ctx.scene.add(B.group);
  const look = { pos: [.35, 1.6, .95], look: [0, .5, 0], fov: 34, state: 'studio' };
  const views = [{ pos: [.5, 1.05, .75], look: [0, .66, 0], fov: 32, state: 'studio' }, { ...look, set: () => B.set({ mouth: .5 }) }, { ...look, set: () => B.set({ mouth: 1 }) }, { pos: [.12, 1.35, .42], look: [0, .42, 0], fov: 40, state: 'studio', set: () => B.set({ mouth: 1 }) }];
  const S = await showcase(ctx, B.group, { front: 'z', state: 'studio', figure: false, strip: [], views, onView: () => B.set({ mouth: 0, label: 0 }) });
  return { ...S, model: B.group, api: B };
}
