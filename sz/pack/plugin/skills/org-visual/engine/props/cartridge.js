// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/cartridge.js: hero 7.62×53R rifle round and its bullet in flight, modelled in code at TRUE SCALE in metres (the size in frame comes from a camera 7–20 cm away, no enlargement).
//   Dimensions (C.I.P.): length 77.0 mm, case 53.5 mm, rim Ø 14.40 × 1.60, body Ø 12.42 at the base, shoulder Ø 11.61 (half angle 19°), neck Ø 8.55, bullet Ø 7.87 with a cylindrical part,
//   a crimp groove and a tangent ogive. The simple round of props/rifle.js (cartridge(), casing()) is for distant shots; this one is for close-ups.
// LOCAL FRAME of the round: axis +Y from the base (y = 0 = base face) to the tip (y = .077). Bullet in flight: +Z = direction of flight, origin at the middle of its length.
//
// cartridge(ctx, { crust = 0, frost = 0, seed = 1, seg = 128, side = 0, outline = 0, env, envK = 1.25, yaw = 0, snowMat }) → {
//   group, len: .077, r: .0072, holeR, meshes: { body, bullet, base, primer, crust, ice, line }, materials: { brass, copper, base, primer, ice, line }, crust, ice,
//   anchors: { base, tip, shoulder, mouth } (Object3D children of the group; world point: anchors.tip.getWorldPosition(v)),
//   setCrust(k)    snow crust 0–1: small lumps (r 0.4–2.4 mm) on the "snow side" (angle `side` about the axis) and near the base, plus a cap of powder on the tip; lump i shows while k > crust[i].t
//   setFrost(k)    rime 0–1: matte white frost per pixel (same side, patches from noise) plus ice crystals (plates 0.25–0.7 mm) that sparkle in the sun; the metal under it turns matte
//   crust          array of { p, n, r, t } (local position, normal, radius, order of falling off 0–1): an effect can drop falling lumps from the same places
//   setOutline(px) thin black outline (inverted hull, constant width in px of the 1080 × 1920 output; 0 = off). The house look has no outlines: keep it off unless a test still asks for it
//   setEnv({ tex, k, yaw })  own environment map for the metal (PMREM; default macroEnv() of the light state at build time), its strength and its turn about the vertical axis (rad): yaw moves the highlight stripes
//   setSpark(k)    strength of the frost sparkles (0 = none) · holeR = radius of the hole the round leaves in snow (rim + 1 mm)
//   snowMat        material of the crust lumps (default: snowMaterial of kit/winter_snow.js)
// }
// rounds(ctx, { n = 3, seed = 2, gap = .025, depth = .012, crust = .8, frost = .5, seg = 96, env, envK, yaw, snowMat }) → { group, items: [cartridge…], holes: [{ x, z, r, depth }], setCrust(k), setFrost(k), setEnv(o), setOutline(px) }
//   n rounds in a row along local +X (spacing gap, each slightly turned and tilted), the bases `depth` below y = 0: y = 0 of the group = the snow surface. holes = holes for a snow bed (local x, z of the group).
// bullet(ctx, { fired = true, seed = 3, seg = 128, env, envK = 1.35, outline = 0 }) → { group, mesh, material, len: .028, d: .0079, setSpin(rad), setEnv(o), setOutline(px), anchors: { tip, base } }
//   D166 bullet (boat tail 8°, cylindrical part with a groove, ogive), +Z = direction of flight, origin at the middle of its length. fired: 4 stripes engraved by the barrel rifling (right-hand twist, about 7°,
//   bright fresh metal), soot on the base. NO glow or emission: the copper reflects sky and snow (macroEnv). setSpin(rad) turns it about +Z (positive = with the rifling, clockwise seen from behind).
// macroEnv(ctx, { state, sun, studio = false }) → PMREM texture: sky from L.STATES[state].sky, a warm glow around the sun (the sharp sun highlight itself comes from the engine's sun light),
//   a band of forest above the horizon, snow below with bright and blue stripes, two bright bands (sunlit drifts) that give highlight stripes along the case. Cached per state and sun direction.
//   studio = true: a product-photo studio (dark warm-grey surround, bright ceiling panel, two strip softboxes and a rim strip).
// COL = metal colours (sRGB). Materials: MeshPhysicalMaterial metals with a clear coat, canvas detail textures (scratches, dents, knurled crimp groove, stamped base), frost and sparkles in onBeforeCompile.
// demo(ctx): sheet on world/showcase.js; the views are listed above demo() at the end of the file.
import * as THREE from 'three';
import * as SNK from '../kit/winter_snow.js';
import { rng, fbm, clamp, lerp, sst } from '../core/util.js';

const { PI, sin, cos, abs, sqrt, hypot, min, max, pow, ceil, floor, round, atan2, exp } = Math, TAU = PI * 2, MM = .001;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lin = hex => new THREE.Color(hex);                                                    // sRGB hex → linear colour (ColorManagement)
const des = (hex, k) => { const c = lin(hex), l = .2126 * c.r + .7152 * c.g + .0722 * c.b; return c.lerp(new THREE.Color(l, l, l), k); };   // reduced saturation (the grade adds about × 1.4)

// ── metal colours (target on screen: brass #d2a64a, tombac #bf6e43, primer #b06a40; the grade adds saturation, so the base colours are less saturated) ─────────────────────────────
export const COL = { brass: '#cfb27a', copper: '#c08d76', primer: '#b48270', anneal: '#a99088', soot: '#3a2a22', ice: '#eef4fb', line: '#17161a' };

// ── PROFILE OF THE CASE AND THE BULLET [axis mm from the base, radius mm, fillet mm (0 = sharp edge)] ───────────────────────────────────────────────────────
// rim: rear edge R .25, circumference Ø 14.4, front chamfer 0.4 × 45°, rim face toward the body; conical body 12.42 → 11.61; 19° shoulder with fillets; neck; mouth with a light crimp.
const CASE_K = [[0, 6.95], [0, 7.20, .25], [1.20, 7.20, .07], [1.60, 6.80, .07], [1.82, 6.21, .16], [40.0, 5.805, .65], [44.4, 4.275, .45], [53.28, 4.275, .08], [53.5, 4.13, 0], [53.5, 3.90]];
// bullet of the round: starts inside the neck (hidden), crimp groove 54.66–55.54 mm (knurled band), cylindrical part, tangent ogive ρ = 48 mm cut at a flat of r .35 mm exactly at 77.0 mm
// (ogive: r(x) = √(ρ² − (x − L0)²) − (ρ − R), length d = √(ρ² − (ρ − R + rm)²) ≈ 18.2 mm, so the cylindrical part reaches L0 ≈ 58.8 mm)
function bulletK(R = 3.935, tip = 77.0, rho = 48, rm = .35) {
  const d = sqrt(rho * rho - pow(rho - R + rm, 2)), L0 = tip - d, N = 46;
  const K = [[52.4, R], [54.55, R, .05], [54.66, R - .13, .03], [55.54, R - .13, .03], [55.65, R, .05], [L0, R, 0, 1]];
  for (let i = 1; i <= N; i++) { const s = i / N, w = 1 - pow(1 - s, 1.6), x = L0 + d * w; K.push([x, max(rm, sqrt(max(0, rho * rho - pow(x - L0, 2))) - (rho - R)), 0, 1]); }
  K[K.length - 1] = [tip, rm, .12]; K.push([tip, 0]); return K;
}

// dense profile: fillets as quadratic arcs, sharp edges doubled (the normals split), long segments split into `step` mm. A point with a 4th element = 1 is a smooth curve point (no fillet, no doubling)
function profile(K, step = .5, nf = 6) {
  const P = [];
  K.forEach((p, i) => { const f = p[2] || 0;
    if (i === 0 || i === K.length - 1 || p[3]) { P.push([p[0], p[1], p[3] ? 0 : 1]); return; }
    if (!f) { P.push([p[0], p[1], 1]); return; }
    const a = K[i - 1], c = K[i + 1], la = hypot(a[0] - p[0], a[1] - p[1]), lc = hypot(c[0] - p[0], c[1] - p[1]);
    const ra = min(f, la * .45) / la, rc = min(f, lc * .45) / lc, A = [p[0] + (a[0] - p[0]) * ra, p[1] + (a[1] - p[1]) * ra], B = [p[0] + (c[0] - p[0]) * rc, p[1] + (c[1] - p[1]) * rc];
    for (let k = 0; k <= nf; k++) { const t = k / nf, u = 1 - t; P.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1], 0]); } });
  const out = [];
  for (let i = 0; i < P.length; i++) { if (i) { const a = P[i - 1], b = P[i], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, ceil(l / step)); for (let k = 1; k < n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), 0]); } out.push(P[i]); }
  return out;
}
// solid of revolution from a dense profile about the Y axis (axis mm → y m). Normals from the profile (smooth / sharp by doubling), UV: u = around, v = axis / 77 mm.
// col(x, th) → [r, g, b] colour factor (vertices), attr(x, th) → value of the custom attribute aK (e.g. the rifling stripe), disp(x, th) → radius offset in mm
function lathe(prof, seg, { col, attr, disp } = {}) {
  const rows = []; prof.forEach((p, i) => { rows.push(p); if (p[2] && i > 0 && i < prof.length - 1) rows.push(p); });
  const nr = rows.length, cu = seg + 1, n = nr * cu, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), cl = col ? new Float32Array(n * 3) : null, ak = attr ? new Float32Array(n) : null, idx = [];
  const segN = (a, b) => { const dx = b[0] - a[0], dr = b[1] - a[1], l = hypot(dx, dr); return l < 1e-9 ? [0, 0] : [-dr / l, dx / l]; };   // (axis, radial) normal of a segment
  for (let j = 0; j < nr; j++) {
    const p = rows[j], dup = j > 0 && rows[j - 1] === p, dupN = j < nr - 1 && rows[j + 1] === p;
    let na; if (j === 0) na = segN(rows[0], rows[1]); else if (j === nr - 1) na = segN(rows[nr - 2], rows[nr - 1]);
    else if (dupN) na = segN(rows[j - 1], p); else if (dup) na = segN(p, rows[j + 1]);
    else { const a = segN(rows[j - 1], p), b = segN(p, rows[j + 1]); na = [a[0] + b[0], a[1] + b[1]]; const l = hypot(na[0], na[1]) || 1; na = [na[0] / l, na[1] / l]; }
    for (let i = 0; i <= seg; i++) { const th = i / seg * TAU, c = cos(th), s = sin(th), r = p[1] + (disp ? disp(p[0], th) : 0), a = j * cu + i;
      pos[a * 3] = r * c * MM; pos[a * 3 + 1] = p[0] * MM; pos[a * 3 + 2] = -r * s * MM;
      nrm[a * 3] = na[1] * c; nrm[a * 3 + 1] = na[0]; nrm[a * 3 + 2] = -na[1] * s;
      uv[a * 2] = i / seg; uv[a * 2 + 1] = p[0] / 77;
      if (cl) { const v = col(p[0], th); cl[a * 3] = v[0]; cl[a * 3 + 1] = v[1]; cl[a * 3 + 2] = v[2]; }
      if (ak) ak[a] = attr(p[0], th); } }
  for (let j = 0; j < nr - 1; j++) { if (rows[j] === rows[j + 1]) continue; for (let i = 0; i < seg; i++) { const a = j * cu + i, b = a + 1, c = a + cu, d = c + 1; idx.push(a, b, d, a, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (cl) g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); if (ak) g.setAttribute('aK', new THREE.BufferAttribute(ak, 1));
  g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// profile radius at axis x (mm) and slope (dr/dx): for crust lumps and crystals (points with the same axis value merge, the last one wins)
function radiusAt(prof) { const xs = [], rs = []; for (const p of prof) { if (xs.length && p[0] <= xs[xs.length - 1] + 1e-6) { rs[rs.length - 1] = p[1]; continue; } xs.push(p[0]); rs.push(p[1]); }
  return x => { let i = 0; while (i < xs.length - 2 && xs[i + 1] < x) i++; const h = xs[i + 1] - xs[i], u = clamp((x - xs[i]) / h); return [lerp(rs[i], rs[i + 1], u), (rs[i + 1] - rs[i]) / h]; }; }

// ── DETAIL TEXTURES (canvas → height → normal map; roughness): lengthwise scratches, small dents, knurled crimp groove, base with stamped marks ───────────────
const _tex = {};
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texOf(cv, srgb = false, wrap = true) { const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }
// height canvas (R = height, 128 = zero) → normal map; mmPx = mm per pixel (u, v), hMax = mm at the full range ±127
function normalFrom(cv, mmPxU, mmPxV, hMax, wrapU = true) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data, out = canvas(w, h), og = out.getContext('2d'), id = og.createImageData(w, h), d = id.data;
  const H = (x, y) => { x = wrapU ? (x + w) % w : clamp(x, 0, w - 1); y = clamp(y, 0, h - 1); return (src[(y * w + x) * 4] - 128) / 127 * hMax; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) / (2 * mmPxU), dy = (H(x, y + 1) - H(x, y - 1)) / (2 * mmPxV), nx = -dx, ny = dy, l = 1 / hypot(nx, ny, 1), a = (y * w + x) * 4;   // v runs against canvas y (flipY): green = −∂h/∂v = +∂h/∂y
    d[a] = (nx * l * .5 + .5) * 255; d[a + 1] = (ny * l * .5 + .5) * 255; d[a + 2] = (l * .5 + .5) * 255; d[a + 3] = 255; }
  og.putImageData(id, 0, 0); return out;
}
function bodyTex(kind) {   // 'case' | 'bullet' | 'fired' → { normal, rough }
  if (_tex[kind]) return _tex[kind];
  const W = kind === 'case' ? 1024 : 512, H = 2048, R = rng(kind === 'case' ? 7711 : kind === 'bullet' ? 7712 : 7713), hc = canvas(W, H), rc = canvas(W, H), hg = hc.getContext('2d'), rg = rc.getContext('2d');
  const circ = kind === 'case' ? 39 : 24.7, len = kind === 'fired' ? 28 : 77, yOf = x => (1 - x / len) * H;           // mm of circumference (u) and of length (v) on the canvas
  hg.fillStyle = 'rgb(128,128,128)'; hg.fillRect(0, 0, W, H); rg.fillStyle = 'rgb(214,214,214)'; rg.fillRect(0, 0, W, H);
  // soft patches of polish / tarnish (roughness)
  for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, r = 30 + 160 * R(), v = R() < .5 ? 175 : 245, gr = rg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); for (const o of [-W, 0, W]) { rg.fillStyle = gr; rg.save(); rg.translate(o, 0); rg.fillRect(x - r, y - r, 2 * r, 2 * r); rg.restore(); } }
  // lengthwise scratches (brass from the charger clip and the magazine): dark = a groove in the relief, lighter in roughness; a few polished strokes
  const nS = kind === 'case' ? 520 : kind === 'bullet' ? 120 : 60;
  for (let i = 0; i < nS; i++) { const x = R() * W, y = R() * H, l = 30 + 700 * pow(R(), 2.2), sl = (R() - .5) * .05, dp = .25 + .75 * R(), wdt = .6 + 1.5 * R(), pol = R() < .3;
    for (const o of [-W, 0, W]) { hg.strokeStyle = `rgba(${round(128 - 70 * dp)},0,0,${.5 + .4 * dp})`; hg.lineWidth = wdt; hg.beginPath(); hg.moveTo(x + o, y); hg.lineTo(x + o + sl * l, y + l); hg.stroke();
      const v = pol ? 150 : 250; rg.strokeStyle = `rgba(${v},${v},${v},.7)`; rg.lineWidth = wdt + 1; rg.beginPath(); rg.moveTo(x + o, y); rg.lineTo(x + o + sl * l, y + l); rg.stroke(); } }
  if (kind === 'case') {
    // small dents on the body (x 3–38 mm): soft pits 0.8–1.6 mm
    for (let i = 0; i < 7; i++) { const x = R() * W, y = yOf(4 + 33 * R()), r = (0.8 + .8 * R()) * W / circ, gr = hg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(30,0,0,.85)'); gr.addColorStop(.6, 'rgba(90,0,0,.35)'); gr.addColorStop(1, 'rgba(128,0,0,0)'); for (const o of [-W, 0, W]) { hg.fillStyle = gr; hg.save(); hg.translate(o, 0); hg.fillRect(x - r, y - r, 2 * r, 2 * r); hg.restore(); } }
    // faint chamber marks around the body near the rim and on the neck
    for (let i = 0; i < 18; i++) { const y = yOf(R() < .5 ? 2 + 4 * R() : 45 + 8 * R()); hg.strokeStyle = 'rgba(100,0,0,.25)'; hg.lineWidth = .8; hg.beginPath(); hg.moveTo(0, y); hg.lineTo(W, y + (R() - .5) * 2); hg.stroke(); }
  }
  if (kind === 'bullet') {   // knurled band in the crimp groove (54.66–55.54 mm): dense slanted grooves
    const y0 = yOf(55.54), y1 = yOf(54.66), n = 170; for (let i = 0; i < n; i++) { const x = i / n * W; for (const o of [-W, 0, W]) { hg.strokeStyle = 'rgba(10,0,0,.95)'; hg.lineWidth = 1.5; hg.beginPath(); hg.moveTo(x + o, y0); hg.lineTo(x + o + 9, y1); hg.stroke(); } }
    rg.fillStyle = 'rgb(240,240,240)'; rg.fillRect(0, y0, W, y1 - y0);
  }
  const mmU = circ / W, mmV = len / H, normal = texOf(normalFrom(hc, mmU, mmV, kind === 'case' ? .022 : kind === 'bullet' ? .028 : .016)), rough = texOf(rc);
  return (_tex[kind] = { normal, rough });
}
// base: colour (brass with tarnished rings, dark primer seam), height (stamped marks, primer crimp ring), roughness. The canvas covers the square ±6.95 mm (UV of RingGeometry).
function baseTex() {
  if (_tex.base) return _tex.base;
  const N = 768, S = N / 13.9, c0 = N / 2, R = rng(4242), cc = canvas(N, N), hc = canvas(N, N), rc = canvas(N, N), cg = cc.getContext('2d'), hg = hc.getContext('2d'), rg = rc.getContext('2d');
  cg.fillStyle = 'rgb(232,232,228)'; cg.fillRect(0, 0, N, N); hg.fillStyle = 'rgb(128,128,128)'; hg.fillRect(0, 0, N, N); rg.fillStyle = 'rgb(205,205,205)'; rg.fillRect(0, 0, N, N);
  const ring = (g, r, w, style) => { g.strokeStyle = style; g.lineWidth = w * S; g.beginPath(); g.arc(c0, c0, r * S, 0, TAU); g.stroke(); };
  for (let i = 0; i < 40; i++) { const r = 3.3 + 3.6 * R(); ring(hg, r, .02 + .03 * R(), `rgba(${R() < .5 ? 110 : 145},0,0,.5)`); ring(rg, r, .05, `rgba(${R() < .5 ? 180 : 230},0,0,.4)`); }   // turning rings
  ring(cg, 3.06, .14, 'rgb(46,40,34)'); ring(hg, 3.06, .14, 'rgb(20,0,0)');                                          // seam around the primer
  ring(hg, 3.55, .30, 'rgba(70,0,0,.9)'); ring(cg, 3.55, .30, 'rgba(150,140,128,.6)'); ring(rg, 3.55, .3, 'rgba(250,0,0,.8)');   // primer crimp ring
  ring(cg, 6.80, .25, 'rgba(170,160,145,.55)');                                                                          // tarnished rim at the edge
  // 4 stamped marks (not letters): an arrow (state property mark), two dots with a dash, a square bracket, a wave. Height 1.6 mm, stroke 0.26 mm, sunk in
  const glyph = (g, k, col, w) => { g.save(); g.translate(c0, c0); g.rotate(k * PI / 2 + .35); g.translate(0, -5.15 * S); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w * S; g.lineCap = 'round'; g.lineJoin = 'round'; const s = S * .8; g.beginPath();
    if (k === 0) { g.moveTo(0, -1 * s); g.lineTo(0, 1 * s); g.moveTo(-.65 * s, -.25 * s); g.lineTo(0, -1 * s); g.lineTo(.65 * s, -.25 * s); }
    else if (k === 1) { g.moveTo(-.7 * s, .6 * s); g.lineTo(.7 * s, .6 * s); g.stroke(); g.beginPath(); g.arc(-.4 * s, -.35 * s, .22 * s, 0, TAU); g.moveTo(.62 * s, -.35 * s); g.arc(.4 * s, -.35 * s, .22 * s, 0, TAU); g.fill(); g.beginPath(); }
    else if (k === 2) { g.moveTo(.55 * s, -.9 * s); g.lineTo(-.45 * s, -.9 * s); g.lineTo(-.45 * s, .9 * s); g.lineTo(.55 * s, .9 * s); g.moveTo(.05 * s, -.3 * s); g.lineTo(.05 * s, .3 * s); }
    else { g.moveTo(-.8 * s, .1 * s); g.bezierCurveTo(-.4 * s, -.8 * s, 0, .8 * s, .3 * s, -.1 * s); g.bezierCurveTo(.5 * s, -.6 * s, .7 * s, -.2 * s, .85 * s, .2 * s); }
    g.stroke(); g.restore(); };
  for (let k = 0; k < 4; k++) { glyph(hg, k, 'rgb(18,0,0)', .27); glyph(cg, k, 'rgb(120,104,84)', .22); glyph(rg, k, 'rgb(250,0,0)', .3); }
  for (let i = 0; i < 5; i++) { const a = R() * TAU, r = 4 + 2.5 * R(), x = c0 + cos(a) * r * S, y = c0 + sin(a) * r * S, l = (.4 + 1.2 * R()) * S, b = R() * TAU; hg.strokeStyle = 'rgba(60,0,0,.6)'; hg.lineWidth = 1.2; hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x + cos(b) * l, y + sin(b) * l); hg.stroke(); }   // dings and scratches
  const out = { color: texOf(cc, true, false), normal: texOf(normalFrom(hc, 13.9 / N, 13.9 / N, .03, false), false, false), rough: texOf(rc, false, false) };
  return (_tex.base = out);
}

// ── ENVIRONMENT MAP FOR METAL IN CLOSE-UPS ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Without it the brass in back light turns black (it reflects only what the world gives it). Dome: sky of the state, glow around the sun, a jagged band of forest above the horizon, snow below (bright with blue
// stripes of tree shadows), two bright bands below the horizon (sunlit drifts) = highlight stripes along the case. Studio = warm-grey surround and softboxes (sheet in the studio).
// Metal reads only through CONTRAST in its reflection: a cylinder reflects the azimuth (vertical stripes along it), the shoulder and the ogive higher elevations (forest band, sky), the rim almost the zenith.
// So: below the horizon bright areas (sunlit snow, "softboxes") alternate with dark ones (snow in tree shadow, a dark body), above the horizon a dark forest band and a bright sky. Azimuths are relative to the sun
// (az = 0 toward the sun): behind a camera that looks into the sun (az ≈ π) a dark gap between two bright bands gives a dark middle and bright stripes on both sides of the round.
const ENV_FS = /* glsl */`precision highp float; varying vec3 vD;
uniform vec3 uSun, uSunC, uZen, uHor, uSnow, uShd, uFor, uBox; uniform float uStudio, uAz;
float wrapA(float a){ return mod(a + 3.14159, 6.28318) - 3.14159; }
float bx(vec3 d, float az, float el, float w, float h){ float da = abs(wrapA(atan(d.z, d.x) - az)), e = asin(clamp(d.y, -1., 1.)) - el; return smoothstep(w, w * .5, da) * smoothstep(h, h * .5, abs(e)); }
void main(){ vec3 d = normalize(vD); float y = d.y, el = asin(clamp(y, -1., 1.)), az = atan(d.z, d.x), rel = wrapA(az - uAz), mu = dot(d, uSun); vec3 c;
  if (uStudio > .5) {
    // product-photo studio: dark warm-grey surround, bright ceiling, warm floor (reflection of a beige table), two vertical strip softboxes and a top panel
    c = vec3(.11, .10, .092) + vec3(.06, .055, .05) * smoothstep(-.2, .4, y);
    if (y < 0.) c = mix(c, vec3(.37, .35, .32), smoothstep(-.02, -.35, y));                // floor: neutral warm grey (orange gave the lower half a rusty tone)
    c += vec3(4.6, 4.3, 4.0) * smoothstep(.78, .93, y);                                 // top panel (narrow: one sharp band of light on a lying round)
    c += vec3(6.5, 6.1, 5.4) * bx(d, 2.25, .15, .22, .75);                             // strip softbox front left
    c += vec3(3.2, 3.4, 3.8) * bx(d, -.75, .1, .16, .7);                               // strip softbox rear right (cooler)
    c += vec3(1.8, 1.75, 1.7) * bx(d, -2.7, .0, .12, .6);                              // narrow rim strip from behind
  } else {
    vec3 sky = mix(uHor, uZen, pow(clamp(y, 0., 1.), .42));
    sky += uSunC * (pow(max(mu, 0.), 5.) * .35 + pow(max(mu, 0.), 32.) * 1.1 + pow(max(mu, 0.), 600.) * 8.);
    float tl = .10 + .07 * (.5 + .5 * sin(az * 5. + 1.3)) + .05 * (.5 + .5 * sin(az * 13. + .4)) + .025 * sin(az * 37. + 2.) + .012 * sin(az * 71.);   // tree tops 6–14° above the horizon
    float fk = (1. - smoothstep(tl - .008, tl + .008, y)) * smoothstep(-.03, .0, y);
    vec3 forest = uFor * (1. + 4. * pow(max(mu, 0.), 6.));
    c = mix(sky, forest, fk);
    if (y < 0.) {
      float pat = .5 + .35 * sin(rel * 2. + 2.1) + .2 * sin(rel * 5. + .4) + .1 * sin(rel * 11. + 2.7);
      vec3 snow = mix(uShd * .32, uSnow, smoothstep(.38, .62, pat));                       // sunlit snow and snow in tree shadow (strong contrast = metal)
      snow += uSunC * .3 * pow(max(cos(rel), 0.), 8.) * exp(el * 5.);                      // bright band below the sun (back light on snow)
      c = mix(snow, uFor * 2.2, exp(el * 14.) * .7);                                       // forest in haze near the horizon
      c *= mix(1., .5, smoothstep(-.9, -1.4, el)); }
    c += uBox * (bx(d, uAz + 3.14159 + .62, -.22, .26, .55) + .8 * bx(d, uAz + 3.14159 - .78, -.18, .2, .5));   // two bright bands behind the camera (sunlit drifts)
    c *= 1. - .82 * bx(d, uAz + 3.14159 - .08, -.25, .3, .6);                                // dark gap right behind the camera (a body, a tree trunk)
  }
  gl_FragColor = vec4(c, 1.); }`;
const ENV_VS = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const _envs = new WeakMap();
export function macroEnv(ctx, { state, sun, studio = false } = {}) {
  const ST = ctx.L.STATES, st = (state || (ctx.state && ctx.state()) || 'winter_gold').replace(/_in$/, ''), S = ST[st] || ST.winter_gold || ST.hill, sd = (sun ? V3(...(sun.isVector3 ? sun.toArray() : sun)) : (ctx.sunDir || S.sun).clone()).normalize();
  const isStudio = studio || st === 'studio', key = (isStudio ? 'studio' : st) + ':' + sd.toArray().map(v => v.toFixed(2)).join(',');
  let cache = _envs.get(ctx); if (!cache) _envs.set(ctx, cache = {}); if (cache[key]) return cache[key];
  const sky = S.sky || ['#3f72cf', '#ffd2a0', '#dfe5f0'], col = new THREE.Color(...(S.col || [1, .8, .5]));
  const az = atan2(sd.z, sd.x);
  // sky in the metal reflection: zenith lightened toward white (saturated blue × copper = violet), snow in shadow grey-blue rather than saturated
  const U = { uSun: { value: sd }, uSunC: { value: col.clone().multiplyScalar(1.6) }, uZen: { value: lin(sky[0]).lerp(lin('#e6edf6'), .55).multiplyScalar(1.45) }, uHor: { value: lin(sky[1]).multiplyScalar(1.35) },
    uSnow: { value: lin('#f6efe6').multiplyScalar(1.7) }, uShd: { value: lin('#a9bfe6').lerp(lin('#8f949e'), .45).multiplyScalar(.6) }, uFor: { value: lin('#1c3028').multiplyScalar(.22) },
    uBox: { value: new THREE.Color(3.2, 3.0, 2.75) }, uAz: { value: az }, uStudio: { value: isStudio ? 1 : 0 } };
  const es = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: ENV_VS, fragmentShader: ENV_FS }), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 96, 48), m); es.add(dome);
  const tex = ctx.pmrem.fromScene(es, 0, .1, 100).texture; dome.geometry.dispose(); m.dispose();
  return (cache[key] = tex);
}

// ── MATERIALS ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// frost and sparkles on the metal (onBeforeCompile): mask from the local position and normal (it sticks to the round when it turns), the metal under it goes matte and white; crystals sparkle when their facet mirrors the sun
const GL_FROST = /* glsl */`
float ctH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
vec3 ctH3(vec3 p){ return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
float ctN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(ctH(i), ctH(i + vec3(1, 0, 0)), f.x), mix(ctH(i + vec3(0, 1, 0)), ctH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(ctH(i + vec3(0, 0, 1)), ctH(i + vec3(1, 0, 1)), f.x), mix(ctH(i + vec3(0, 1, 1)), ctH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
function frostify(m, U, key) {
  m.customProgramCacheKey = () => 'ct-' + key;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCtP, vCtN;\n#ifdef CT_GROOVE\nattribute float aK; varying float vCtK;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCtP = position; vCtN = objectNormal;\n#ifdef CT_GROOVE\nvCtK = aK;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCtP, vCtN; uniform float uCtFrost, uCtSide, uCtSpark; uniform vec3 uCtSun, uCtSunC, uCtIce;\n#ifdef CT_GROOVE\nvarying float vCtK;\n#endif\n' + GL_FROST)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
float ctF = 0.; vec3 ctP = vCtP * 1000.;
#ifdef CT_GROOVE
roughnessFactor = mix(roughnessFactor, .09, max(vCtK, 0.)); diffuseColor.rgb *= (1. + .34 * max(vCtK, 0.)) * (1. - .8 * min(-vCtK, 1.) * step(vCtK, 0.));
#endif
if (uCtFrost > .001) { vec3 n0 = normalize(vCtN); float sd = clamp(cos(atan(-n0.z, n0.x) - uCtSide) * .5 + .5, 0., 1.), lo = 1. - smoothstep(4., 22., ctP.y);
  float nz = ctN(ctP * .55) * .55 + ctN(ctP * 1.7 + 11.) * .3 + ctN(ctP * 5.2 + 3.) * .15, cover = uCtFrost * (.25 + .85 * sd + .35 * lo);
  ctF = smoothstep(.0, .12, cover - nz) * min(1., uCtFrost * 1.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCtIce * (.82 + .18 * ctN(ctP * 14.)), ctF); metalnessFactor = mix(metalnessFactor, 0., ctF); roughnessFactor = mix(roughnessFactor, .62, ctF); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (ctF > .01 && uCtSpark > 0.) { vec3 ci = floor(ctP / .11), r = ctH3(ci); vec3 fn = normalize(normal + (r - .5) * 1.5), Lv = normalize((viewMatrix * vec4(uCtSun, 0.)).xyz), Hh = normalize(Lv + normalize(vViewPosition));
  float g = pow(max(dot(fn, Hh), 0.), 260.) * step(.55, r.z) * smoothstep(-.05, .25, dot(normal, Lv)); totalEmissiveRadiance += uCtSunC * g * ctF * uCtSpark * 2.5; }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - ctF;\n#endif');
  };
  return m;
}
function metal(ctx, { color, rough = .25, clear = .35, clearR = .1, env, envK = 1.3, tex, vc = false, groove = false, U, key }) {
  const m = new THREE.MeshPhysicalMaterial({ color: lin(color), metalness: 1, roughness: rough, clearcoat: clear, clearcoatRoughness: clearR, envMap: env || null, envMapIntensity: envK, vertexColors: vc });
  if (tex) { if (tex.normal) { m.normalMap = tex.normal; m.normalScale = new THREE.Vector2(1, 1); } if (tex.rough) m.roughnessMap = tex.rough; if (tex.color) m.map = tex.color; }
  if (groove) m.defines = { ...(m.defines || {}), CT_GROOVE: 1 };
  return frostify(m, U, key + (groove ? '-g' : '') + (tex && tex.color ? '-c' : ''));
}
// outline: inverted hull, vertex moved along the normal in screen space = constant width in output px
function lineMat(ctx, U) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uPx: U.uCtLine, uRes: { value: new THREE.Vector2(ctx.W, ctx.H) }, uCol: { value: lin(COL.line) } },
    vertexShader: `uniform float uPx; uniform vec2 uRes; void main(){ vec4 cp = projectionMatrix * modelViewMatrix * vec4(position, 1.); vec3 nv = normalize(normalMatrix * normal); vec2 dn = (projectionMatrix * vec4(nv, 0.)).xy;
      float l = length(dn); if (l > 1e-6) cp.xy += dn / l * uPx * 2. / uRes * cp.w; gl_Position = cp; }`,
    fragmentShader: 'uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.); }' });
}
// snow lump: an irregular loaf (sphere with displaced vertices), flatter bottom
const _lumpGeo = {}; function lumpGeo(seed = 1) { if (_lumpGeo[seed]) return _lumpGeo[seed]; const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position, o = seed * 13.7;   // indexed sphere: smooth normals (a non-indexed icosahedron gave facets = pebbles)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .32 * (fbm(x * 1.3 + o, z * 1.3 + y * 1.1 + o, 3) - .5) * 2; p.setXYZ(i, x * k, max(y * k * .78, -.35), z * k); }
  g.computeVertexNormals(); return (_lumpGeo[seed] = g); }
// ice crystal: hexagonal plate (flat, thickness 8 % of the diameter)
const _iceGeo = { g: null }; function iceGeo() { if (_iceGeo.g) return _iceGeo.g; const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = i % 2 ? .82 : 1; i ? s.lineTo(cos(a) * r, sin(a) * r) : s.moveTo(cos(a) * r, sin(a) * r); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .03, bevelSize: .06, bevelSegments: 1 }); g.rotateX(-PI / 2); g.translate(0, -.04, 0); g.computeVertexNormals(); return (_iceGeo.g = g); }

// crust lumps: the snow material of kit/winter_snow.js (sparkle and blue shade), one per round; a world can pass its own as snowMat
function crustMat(ctx) { return SNK.snowMaterial(ctx, { ripple: 0, crust: .35, sparkle: 1.5, packed: .1 }); }

// ── ROUND ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function cartridge(ctx, { crust = 0, frost = 0, seed = 1, seg = 128, side = 0, outline = 0, env, envK = 1.25, yaw = 0, snowMat } = {}) {
  const R = rng(seed * 977 + 13), group = new THREE.Group(); group.name = 'cartridge';
  const U = { uCtFrost: { value: 0 }, uCtSide: { value: side }, uCtSpark: { value: 1 }, uCtSun: ctx.U.sunDir, uCtSunC: { value: new THREE.Color(1, 1, 1) }, uCtIce: { value: lin(COL.ice) }, uCtLine: { value: outline } };
  const envT = env || macroEnv(ctx);
  // case: vertex colour = annealing of the neck and shoulder (a faint brown-violet tint ≤ 25 %) + a slight unevenness
  const an = lin(COL.anneal), br = lin(COL.brass), ak = [an.r / br.r, an.g / br.g, an.b / br.b].map(v => clamp(v, .55, 1.2)), o1 = R() * 50;
  const cProf = profile(CASE_K, .5), bProf = profile(bulletK(), .45);
  const body = lathe(cProf, seg, { col: (x, th) => { const w = .24 * sst(37, 43.5, x + 1.6 * (fbm(cos(th) * 2 + o1, sin(th) * 2 + o1, 2) - .5)) * (1 - .3 * sst(50, 53.5, x)), k = 1 - .04 * (fbm(x * .12 + o1, th * .9, 2) - .5); return [lerp(1, ak[0], w) * k, lerp(1, ak[1], w) * k, lerp(1, ak[2], w) * k]; } });
  const bul = lathe(bProf, seg);
  const tB = bodyTex('case'), tC = bodyTex('bullet'), tD = baseTex();
  const M = { brass: metal(ctx, { color: COL.brass, rough: .27, clear: .4, env: envT, envK, tex: tB, vc: true, U, key: 'brass' }),
    copper: metal(ctx, { color: COL.copper, rough: .30, clear: .25, env: envT, envK, tex: tC, U, key: 'copper' }),
    base: metal(ctx, { color: COL.brass, rough: .30, clear: .3, env: envT, envK, tex: tD, U, key: 'base' }),
    primer: metal(ctx, { color: COL.primer, rough: .38, clear: .15, env: envT, envK, U, key: 'primer' }) };
  M.line = lineMat(ctx, U);
  const mk = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; group.add(o); return o; };
  const meshes = { body: mk(body, M.brass, 'case'), bullet: mk(bul, M.copper, 'bullet') };
  const ringG = new THREE.RingGeometry(3.0 * MM, 6.95 * MM + 1e-6, 192, 6).rotateX(PI / 2); meshes.base = mk(ringG, M.base, 'base');
  const prG = new THREE.CircleGeometry(3.0 * MM, 96).rotateX(PI / 2).translate(0, .05 * MM, 0); meshes.primer = mk(prG, M.primer, 'primer');
  // outline
  const lineG = new THREE.Group(); lineG.name = 'outline'; for (const g of [body, bul]) { const l = new THREE.Mesh(g, M.line); l.renderOrder = -1; lineG.add(l); } lineG.visible = outline > 0; group.add(lineG); meshes.line = lineG;
  const sunUpd = () => { const s = ctx.sun; U.uCtSunC.value.copy(s.color).multiplyScalar(s.visible ? s.intensity : 0); };
  meshes.body.onBeforeRender = sunUpd;
  // anchors
  const anchors = {}; for (const [k, y] of [['base', 0], ['tip', 77 * MM], ['shoulder', 42.2 * MM], ['mouth', 53.5 * MM]]) { const a = new THREE.Object3D(); a.name = 'ct:' + k; a.position.set(0, y, 0); group.add(a); anchors[k] = a; }
  // ── snow crust: lumps on the snow side (angle side), more near the base and on the shoulder, a cap on the tip ──
  const rC = radiusAt(cProf.filter(p => p[0] > 1.9 && p[0] < 53.3)), rBu = radiusAt(bProf.filter(p => p[0] > 55.7)), surf = (x, th) => { const isB = x > 53.3, [r, dr] = isB ? rBu(x) : rC(x), c = cos(th), s = sin(th), ln = hypot(1, dr);
    return { p: V3(r * c * MM, x * MM, -r * s * MM), n: V3(c / ln, -dr / ln, -s / ln).normalize() }; };
  const crustL = [], NC = 64;
  for (let tries = 0; crustL.length < NC && tries < 4000; tries++) { const x = 2.2 + 74 * R(), th = R() * TAU, sd = .5 + .5 * cos(th - side), w = (.12 + .88 * pow(sd, 1.6)) * (x > 70 ? 1.8 : 1) * (1 + 1.6 * exp(-(x - 2) / 7) + .8 * exp(-pow((x - 42) / 3, 2)));
    if (R() * 2.4 > w) continue; const s = surf(min(x, 76.4), th), rr = (x > 69 ? .4 + .8 * pow(R(), 2) : .55 + 2.5 * pow(R(), 2.2)) * MM; crustL.push({ p: s.p, n: s.n, r: rr, t: R() * .92 + .04 }); }
  for (let i = 0; i < 7; i++) { const th = side + (R() - .5) * 2.2, x = 74.5 + 2.2 * R(), s = surf(min(x, 76.6), th); crustL.push({ p: s.p.add(V3(0, .25 * MM, 0)), n: s.n.lerp(V3(0, 1, 0), .6).normalize(), r: (.35 + .5 * R()) * MM, t: .3 + .65 * R() }); }   // cap of powder on the tip
  const cmat = snowMat || crustMat(ctx), crustM = new THREE.InstancedMesh(lumpGeo(1), cmat, crustL.length); crustM.name = 'crust'; crustM.castShadow = true; crustM.receiveShadow = true; group.add(crustM); meshes.crust = crustM;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V3(), _p = V3(), UP = V3(0, 1, 0), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), AX = V3(1, 0, 0);
  crustL.forEach(c => { c.rot = R() * TAU; c.sx = .75 + .6 * R(); c.zParam = .75 + .6 * R(); c.sy = .65 + .45 * R(); });
  let crustK = -1; const setCrust = k => { k = clamp(k); if (k === crustK) return; crustK = k; crustL.forEach((c, i) => { const v = clamp((k - c.t) / .08); _q.setFromUnitVectors(UP, c.n).multiply(_q2.setFromAxisAngle(UP, c.rot)); _s.set(c.r * c.sx, c.r * c.sy, c.r * c.zParam).multiplyScalar(v + 1e-4); _p.copy(c.n).multiplyScalar(c.r * (.42 - .4)).add(c.p);
    crustM.setMatrixAt(i, _m.compose(_p, _q, _s)); }); crustM.instanceMatrix.needsUpdate = true; crustM.visible = k > .001; crustM.computeBoundingSphere(); };
  // ── ice crystals (frost) ──
  const iceL = []; for (let tries = 0; iceL.length < 60 && tries < 3000; tries++) { const x = 3 + 72 * R(), th = R() * TAU, sd = .5 + .5 * cos(th - side); if (R() > pow(sd, 1.3) * .9 + .05) continue; const s = surf(min(x, 76.2), th); iceL.push({ p: s.p, n: s.n, r: (.22 + .5 * pow(R(), 1.8)) * MM, t: R() * .9 + .05, tilt: (R() - .5) * 1.4, rot: R() * TAU }); }
  M.ice = new THREE.MeshPhysicalMaterial({ color: lin('#f4f8fc'), roughness: .07, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMap: envT, envMapIntensity: envK * 1.1, specularIntensity: 1, ior: 1.31 });
  const iceM = new THREE.InstancedMesh(iceGeo(), M.ice, iceL.length); iceM.name = 'frostIce'; iceM.castShadow = false; iceM.receiveShadow = true; group.add(iceM); meshes.ice = iceM;
  let frostK = -1; const setFrost = k => { k = clamp(k); if (k === frostK) return; frostK = k; for (const m of [M.brass, M.copper, M.base, M.primer]) m.userData.f = k; U.uCtFrost.value = k;
    iceL.forEach((c, i) => { const v = clamp((k - c.t) / .1); _q.setFromUnitVectors(UP, c.n).multiply(_q2.setFromAxisAngle(AX, c.tilt)).multiply(_q3.setFromAxisAngle(UP, c.rot)); _s.setScalar(c.r * (v + 1e-4)); _p.copy(c.n).multiplyScalar(.06 * MM).add(c.p); iceM.setMatrixAt(i, _m.compose(_p, _q, _s)); });
    iceM.instanceMatrix.needsUpdate = true; iceM.visible = k > .001; iceM.computeBoundingSphere(); };
  const mats = [M.brass, M.copper, M.base, M.primer, M.ice];
  const api = { group, len: .077, r: .0072, holeR: .0082, meshes, materials: M, anchors, crust: crustL, ice: iceL, setCrust, setFrost,
    setOutline(px) { U.uCtLine.value = px; lineG.visible = px > 0; },
    setEnv({ tex, k, yaw: y } = {}) { for (const m of mats) { if (tex) m.envMap = tex; if (k !== undefined) m.envMapIntensity = m === M.ice ? k * 1.1 : k; if (y !== undefined) m.envMapRotation.set(0, y, 0); m.needsUpdate = !!tex || m.needsUpdate; } },
    setSpark(k) { U.uCtSpark.value = k; } };
  if (yaw) api.setEnv({ yaw }); setCrust(crust); setFrost(frost);
  return api;
}

// ── more rounds in snow ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function rounds(ctx, { n = 3, seed = 2, gap = .025, depth = .012, crust = .8, frost = .5, seg = 96, env, envK, yaw = 0, snowMat } = {}) {
  const R = rng(seed * 31 + 7), group = new THREE.Group(); group.name = 'rounds'; const items = [], holes = [];
  for (let i = 0; i < n; i++) { const c = cartridge(ctx, { seed: seed * 10 + i, seg, crust: crust * (.6 + .4 * R()), frost: frost * (.7 + .3 * R()), side: R() * TAU, env, envK, yaw, snowMat }), x = (i - (n - 1) / 2) * gap + (R() - .5) * .003, z = (R() - .5) * .004, d = depth * (.85 + .3 * R());
    c.group.position.set(x, -d, z); c.group.rotation.set((R() - .5) * .06, R() * TAU, (R() - .5) * .06, 'YXZ'); group.add(c.group); items.push(c); holes.push({ x, z, r: c.holeR, depth: d }); }
  const each = f => (...a) => items.forEach(c => c[f](...a));
  return { group, items, holes, setCrust: each('setCrust'), setFrost: each('setFrost'), setEnv: each('setEnv'), setOutline: each('setOutline') };
}

// ── BULLET IN FLIGHT ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// D166: Ø 7.87 mm, length 28 mm; flat base Ø 6.7 with soot, boat tail 4 mm (8.3°), cylindrical part 4–13.4 mm with a groove at 12.2–12.9 mm, ogive 13.4 → 28 mm (ρ ≈ 28.7 mm), flat tip r .3
export function bullet(ctx, { fired = true, seed = 3, seg = 128, env, envK = 1.35, outline = 0 } = {}) {
  // ogive cut at a flat rm exactly at 28 mm: ρ = (Lg² + (R − rm)²) / (2 (R − rm)), r(x) = √(ρ² − (x − L0)²) − (ρ − R)
  const Rr = 3.935, rm = .3, L0 = 13.4, Lg = 28 - L0, rho = (Lg * Lg + pow(Rr - rm, 2)) / (2 * (Rr - rm));
  const K = [[0, 0], [0, 3.36, .18], [4.0, Rr, .9], [12.15, Rr, .04], [12.22, Rr - .11, .02], [12.88, Rr - .11, .02], [12.95, Rr, .04], [L0, Rr, 0, 1]];
  for (let i = 1; i <= 40; i++) { const s = i / 40, w = 1 - pow(1 - s, 1.5), x = L0 + Lg * w; K.push([x, max(rm, sqrt(max(0, rho * rho - pow(x - L0, 2))) - (rho - Rr)), 0, 1]); }
  K[K.length - 1] = [28, rm, .1]; K.push([28, 0]);
  const prof = profile(K, .3), TW = 7 * PI / 180;
  // rifling stripes: 4 stripes about 1.5 mm wide, right-hand twist (the angle grows along the axis), full on the cylindrical part, fading toward the tail and the ogive. aK > 0 = stripe bottom (bright fresh metal), aK < 0 = stripe edge (dark groove wall)
  const gD = (x, th) => { const a = th - x * Math.tan(TW) / Rr, m = (a / (PI / 2)) % 1; return abs((m < 0 ? m + 1 : m) - .5) * (PI / 2) * Rr; }, gW = x => fired ? sst(2.2, 4.3, x) * (1 - sst(13.0, 15.5, x)) : 0;
  const gK = (x, th) => { const w = gW(x); if (!w) return 0; const d = gD(x, th); return w * ((1 - sst(.60, .72, d)) - 2.2 * exp(-pow((d - .76) / .1, 2))); };
  const g = lathe(prof, seg > 160 ? seg : 192, { attr: gK, disp: (x, th) => -.1 * gW(x) * (1 - sst(.60, .80, gD(x, th))), col: x => x < .02 ? [.32, .26, .22] : x < 1.2 ? [lerp(.55, 1, sst(.2, 1.2, x)), lerp(.5, 1, sst(.2, 1.2, x)), lerp(.47, 1, sst(.2, 1.2, x))] : [1, 1, 1] });
  g.rotateX(PI / 2).translate(0, 0, -.014);
  const U = { uCtFrost: { value: 0 }, uCtSide: { value: 0 }, uCtSpark: { value: 0 }, uCtSun: ctx.U.sunDir, uCtSunC: { value: new THREE.Color() }, uCtIce: { value: lin(COL.ice) }, uCtLine: { value: outline } };
  const envT = env || macroEnv(ctx), mat = metal(ctx, { color: COL.copper, rough: .26, clear: .3, env: envT, envK, tex: bodyTex('fired'), vc: true, groove: true, U, key: 'fired' });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'bullet'; mesh.castShadow = mesh.receiveShadow = true;
  const spin = new THREE.Group(), group = new THREE.Group(); spin.add(mesh); group.add(spin); group.name = 'bulletFlight';
  const line = new THREE.Mesh(g, lineMat(ctx, U)); line.visible = outline > 0; spin.add(line);
  const anchors = { tip: new THREE.Object3D(), base: new THREE.Object3D() }; anchors.tip.position.z = .014; anchors.base.position.z = -.014; group.add(anchors.tip, anchors.base);
  return { group, mesh, len: .028, d: .0079, anchors, material: mat, setSpin(a) { spin.rotation.z = a; },
    setEnv({ tex, k, yaw } = {}) { if (tex) { mat.envMap = tex; mat.needsUpdate = true; } if (k !== undefined) mat.envMapIntensity = k; if (yaw !== undefined) mat.envMapRotation.set(0, yaw, 0); },
    setOutline(px) { U.uCtLine.value = px; line.visible = px > 0; } };
}

// ── DEMO ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// ?m=props/cartridge: world/showcase.js in the studio state the round standing on the floor (snow ground '#e8edf2' in the other states); camera range .004–4000 m (the close-ups are 7–20 cm away).
//   t = 0–3 sheet angles · 4–6 light strip (yard, grey, moon) ·
//   7–11 before/after views (the cameras of the source demo): 7 profile floating above the floor (studio) · 8 base close-up (studio) · 9 three-quarter, leaning on the floor (studio) ·
//        10 fired bullet in flight from the side and 11 from the front, 35 cm above the snow ground in winter_gold (world/states_winter.js) with the gold reflection map ·
//   12 crusted and frosted round (crust .85, frost .55) standing on the floor, studio · 13 the same round in winter_gold back light (frost sparkles) · 14 three rounds in a row with crust and frost.
// URL (demo only): ct_crust, ct_frost (crusted views), ct_env (environment strength), ct_line (outline px).
// Studio grade: a light state without `post` keeps the grade of the view before it, and showcase.js applies the strip states after it builds the studio, so the demo puts back the stage grade
//   with the studio settings of world/studio.js whenever a studio view starts (studioGrade, as in props/rifle.js; the merge should move this into showcase.js).
function studioGrade(ctx, size) {
  const P = ctx.post.P, P0 = {}; for (const k in P) P0[k] = P[k] && P[k].clone ? P[k].clone() : P[k];
  return () => { for (const k in P0) { if (typeof P0[k] === 'number') P[k] = P0[k]; else if (P0[k] && P0[k].copy && P[k] && P[k].copy) P[k].copy(P0[k]); }
    Object.assign(P, { aoRad: size * .16, aoStr: .85, fogDen: 0, bloom: .12 }); P.sunDir.copy(ctx.sunDir); ctx.U.expo.value = P.expo; };
}
export async function demo(ctx) {
  const { scene, Q } = ctx, q = (k, d) => Q.has(k) ? +Q.get(k) : d, { showcase } = await import('../world/showcase.js');
  await import('../world/states_winter.js');
  const ST = ctx.L.STATES, GOLD = 'winter_gold';
  ctx.setRange(.004, 4000);
  const EK = q('ct_env', 1.25), LINE = q('ct_line', 0), envStudio = macroEnv(ctx, { studio: true, sun: ST.studio.sun }), envGold = macroEnv(ctx, { state: GOLD, sun: ST[GOLD].sun });
  const show = cartridge(ctx, { seed: 5, env: envStudio, envK: EK, outline: LINE });
  const hero = cartridge(ctx, { crust: q('ct_crust', .85), frost: q('ct_frost', .55), seed: 1, side: 2.4, env: envStudio, envK: EK, outline: LINE });
  const rnd = rounds(ctx, { n: 3, seed: 4, env: envStudio, envK: EK, crust: .5, frost: .35 }); rnd.setOutline(LINE);
  const bl = bullet(ctx, { env: envGold, envK: EK, outline: LINE });
  const root = new THREE.Group(); root.name = 'cartridgeDemo'; root.add(show.group, hero.group, rnd.group, bl.group); scene.add(root);
  const rest = () => { show.group.visible = true; hero.group.visible = rnd.group.visible = bl.group.visible = false; show.group.position.set(0, 0, 0); show.group.rotation.set(0, 0, 0); };
  rest(); const box = new THREE.Box3().setFromObject(show.group), zParam = box.getSize(V3()), regrade = studioGrade(ctx, Math.max(.3, Math.max(zParam.x, zParam.y, zParam.z) * .5));   // the studio size showcase.js uses
  // base close-up of the source demo: the round turned base toward the camera, the camera 8 cm in front of the base, slightly to the side (a piece of the body shows)
  const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.2, .55, .2, 'YXZ')), B1 = V3(0, .05, 0), N1 = V3(0, -1, 0).applyQuaternion(q1), P1 = V3().crossVectors(N1, V3(0, 1, 0)).normalize();
  const K1 = B1.clone().addScaledVector(N1, .074).addScaledVector(P1, .016).add(V3(0, .012, 0)), L1 = B1.clone().addScaledVector(N1, -.006);
  // bullet in flight along +X, 35 cm above the ground; the camera beside it (+Z) and ahead of it; crusted round seen against the gold sun
  const BP = [0, .35, 0], flight = () => { bl.group.visible = true; show.group.visible = false; bl.group.position.set(...BP); bl.group.rotation.set(0, PI / 2, 0); bl.setSpin(.6); };
  const sd = ST[GOLD].sun, sh = V3(sd.x, 0, sd.z).normalize(), crusted = env => { show.group.visible = false; hero.group.visible = true; hero.group.rotation.set(0, .4, 0); hero.setEnv({ tex: env }); };
  const views = [
    { pos: [0, .045, .44], look: [0, .045, 0], fov: 22, set() { show.group.rotation.set(0, 0, -PI / 2); show.group.position.set(-.0385, .045, 0); } },   //  7 BA: profile
    { pos: K1.toArray(), look: L1.toArray(), fov: 30, set() { show.group.quaternion.copy(q1); show.group.position.copy(B1); } },                         //  8 BA: base
    { pos: [.11, .085, .155], look: [0, .043, 0], fov: 30, set() { show.group.rotation.set(0, -.6, .36, 'YXZ'); show.group.position.set(-.012, .0065, 0); } },   //  9 BA: leaning three-quarter
    { pos: [0, .372, .115], look: BP, fov: 34, state: GOLD, set: flight },                                                                               // 10 BA: bullet from the side
    { pos: [.066, .378, .06], look: [-.002, .35, 0], fov: 34, state: GOLD, set: flight },                                                                // 11 BA: bullet from the front
    { pos: [.12, .085, .18], look: [0, .038, 0], fov: 30, set() { crusted(envStudio); } },                                                               // 12 crust and frost (studio)
    { pos: [-sh.x * .22, .07, -sh.z * .22], look: [0, .038, 0], fov: 30, state: GOLD, set() { crusted(envGold); } },                                   // 13 the same in gold back light
    { pos: [.14, .1, .19], look: [0, .032, 0], fov: 30, set() { show.group.visible = false; rnd.group.visible = true; rnd.group.position.set(0, .012, 0); } },   // 14 three rounds
  ].map(v => ({ state: 'studio', ...v }));
  return showcase(ctx, root, { state: 'studio', ground: '#e8edf2', box, figure: false, views, onView: (i, v) => { rest(); if (v.state === 'studio') regrade(); } });
}
