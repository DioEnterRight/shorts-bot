// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/bat_bomb.js: the bat bomb: an olive canister with a yellow band and leather straps, carrying a red alarm clock as its timer (brass bells, hammer, handle, feet, winding key)
// and a twisted red-and-white wire from the clock to the filler cap. Hero scale: the canister is 0.67 m long; scale the whole group for a shot (e.g. 0.15 when a bat carries it).
// build(ctx, { time, parent }) → { group, mat, parts: { can, clock, cap }, set({ time }) }
//   time = [h, m, s] shown by the hands (default 10:10:35); set({ time }) moves the hands (a pure function of the time you pass, e.g. a countdown). parent = Object3D to add the group to
//   (default ctx.scene; null = not added). mat = the materials (shared names: olive, oliveFlat, red, redDark, brass, leather, leatherFlat, dial, ink, wire).
// Units and axes: metres; the canister axis = X (filler cap on the +X dome), FRONT (clock face, buckles) = +Z, Y up; it stands on the ground at y = 0. On the back (−Z) two harness loops
//   (a bat wears it like a backpack).
// Textures are painted in code at build time (no image files): canister paint (olive with painted variation, a chipped yellow band, worn seams, fine scratches; detail fades to the mean
//   colour at the dome poles, where the texture rows converge), the dial (cream, numerals 1–12 in the pack's caption font core/Montserrat.ttf with a bold sans fallback, minute dots),
//   twisted wire stripes and stitched leather.
// demo: ?m=props/bat_bomb (world/showcase.js in the 'studio' state, front = +Z)  t0–3 sheet · t4–6 light strip (yard, grey, moon) · t7–11 the original turntable sheet (the prop turns,
//   the camera stays: yaw / pitch t7 −34° / 14°, t8 0° / 4° front, t9 −90° / 4° side, t10 148° / 14° rear three-quarter, t11 −20° / 62° top) · t12 the timer close-up at 11:58:40.
import * as THREE from 'three';
import { rng } from '../core/util.js';
const PI = Math.PI, TAU = PI * 2, rad = d => d * PI / 180;
export const DIM = { R: .16, LC: .366, DD: .15, strapX: [-.095, .095], strapW: .05, strapT: .011, CLR: .148, CD: .10, capA: rad(48), buckleA: rad(-12) };

// ── code-made textures (the recipes of the original painted maps; no image files) ──
// seeded value noise that matches an upscaled random grid: cell = grid cell in pixels of the map; 0–1, mean ≈ 0.5
const vn = (x, y, s) => { const h = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); }, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
const noise = (x, y, cell, seed) => vn(x / cell, y / cell, seed);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const toTex = (c, repeat) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
// fills a w × h canvas pixel by pixel: fn(x, y, out) writes RGB 0–255 into out
function pixels(w, h, fn) { const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, o = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { fn(x, y, o); const k = (y * w + x) * 4; d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255; }
  g.putImageData(im, 0, 0); return c; }
// canister paint: u = around, v = along the axis (row 0 = the −X end). Olive with painted variation, a yellow band at x = +0.045 m (0.046 wide) with chipped edges,
// lighter worn rings at the seams, fine scratches; toward the dome poles the detail fades to the base colour (the texture rows converge there)
function canisterTex() {
  const W = 2048, H = 1024, LEN = .666, bc = (.045 + LEN / 2) / LEN, half = .023 / LEN, seams = [.150 / LEN, 1 - .150 / LEN], base = [92, 86, 60];
  const sc = canvas(W, H), sg = sc.getContext('2d'), R = rng(36);   // scratches (blurred light lines) on a black layer
  sg.fillStyle = '#000'; sg.fillRect(0, 0, W, H); sg.filter = 'blur(0.8px)'; sg.lineCap = 'butt';
  for (let i = 0; i < 130; i++) { const x = R() * W, y = R() * H, l = 20 + R() * 100, a = (R() - .5) + (R() < .6 ? 0 : PI / 2), k = Math.round(60 + R() * 90);
    sg.strokeStyle = `rgb(${k},${k},${k})`; sg.lineWidth = 1 + Math.floor(R() * 3); sg.beginPath(); sg.moveTo(x, y); sg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); sg.stroke(); }
  const S = sg.getImageData(0, 0, W, H).data;
  return toTex(pixels(W, H, (x, y, o) => { const v = y / (H - 1), m0 = 1 + .16 * (noise(x, y, 260, 2) - .5) + .07 * (noise(x, y, 70, 3) - .5);
    let r = base[0] * m0 * (1 + .05 * (noise(x, y, 180, 4) - .5)), g = base[1] * m0, b = base[2] * m0;
    if (Math.abs(v - bc) < half + .02) { const edge = .008 * (noise(x, y, 24, 5) - .5) + .005 * (noise(x, y, 7, 6) - .5); let m = clamp((half - Math.abs(v - bc + edge)) / .0025);
      if (m > 0) { m *= 1 - clamp((noise(x, y, 9, 7) - .90) / .04) * .8; const k = 1 + .10 * (noise(x, y, 60, 8) - .5); r += (186 * k - r) * m; g += (146 * k - g) * m; b += (54 * k - b) * m; } }
    for (const s of seams) if (Math.abs(v - s) < .05) { const k = 1 + .10 * Math.exp(-(((v - s) / .012) ** 2)) * (.5 + noise(x, y, 16, 9)); r *= k; g *= k; b *= k; }
    const k = 1 + .16 * S[(y * W + x) * 4] / 255, dt = sst(.015, .11, v) * sst(.015, .11, 1 - v);
    o[0] = base[0] * (1 - dt) + r * k * dt; o[1] = base[1] * (1 - dt) + g * k * dt; o[2] = base[2] * (1 - dt) + b * k * dt; }));
}
// alarm-clock dial: cream, slightly darker toward the rim (shadow of the bezel), numerals 1–12, small minute dots
async function dialTex() {
  const n = 1024; let fam = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
  try { const f = new FontFace('BombDial', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); fam = 'BombDial'; } catch (e) { /* font not installed: bold sans fallback */ }
  const c = pixels(n, n, (x, y, o) => { const r = Math.hypot(x - n / 2, y - n / 2) / (n / 2), k = (1 - .10 * clamp((r - .55) / .45) ** 2) * (.985 + .03 * noise(x, y, 90, 1)); o[0] = 224 * k; o[1] = 210 * k; o[2] = 176 * k; });
  const g = c.getContext('2d'); g.fillStyle = 'rgb(46,38,34)'; g.font = `800 ${Math.round(n * .115)}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 1; k <= 12; k++) { const a = (k * 30 - 90) * PI / 180; g.fillText(String(k), n / 2 + Math.cos(a) * n * .365, n / 2 + Math.sin(a) * n * .365); }
  g.fillStyle = 'rgb(120,104,86)'; for (let k = 0; k < 60; k++) { if (k % 5 === 0) continue; const a = k * 6 * PI / 180; g.beginPath(); g.arc(n / 2 + Math.cos(a) * n * .455, n / 2 + Math.sin(a) * n * .455, 3, 0, TAU); g.fill(); }
  return toTex(c);
}
// twisted wire: slanted red and white stripes (a tile; u along the wire, v around it)
const wireTex = () => toTex(pixels(256, 64, (x, y, o) => { const ph = ((x / 256) * 2 + y / 64) % 1, t = clamp((Math.abs(ph - .5) - .22) / .04);
  o[0] = 200 + 36 * t; o[1] = 52 + 176 * t; o[2] = 44 + 170 * t; }), [16, 1]);
// strap leather: u along the strap, v across it; darker edges and a row of stitches near both edges
function leatherTex() { const w = 512, h = 128, c = pixels(w, h, (x, y, o) => { const vv = Math.abs(-1 + 2 * y / (h - 1)), k = (1 + .14 * (noise(x, y, 40, 11) - .5) + .06 * (noise(x, y, 6, 12) - .5)) * (1 - .22 * clamp((vv - .72) / .28));
    o[0] = 168 * k; o[1] = 122 * k; o[2] = 82 * k; }), g = c.getContext('2d');
  g.fillStyle = 'rgb(206,176,136)'; for (const y of [Math.floor(h * .15), Math.floor(h * .85)]) for (let x = 4; x < w; x += 22) g.fillRect(x, y - 1.5, 12, 3);
  return toTex(c, [5, 1]); }
const lathe = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-5), p[1])), seg);
// rounded rectangle as a closed profile (r0…r1 × y0…y1), corner c
function rrect(r0, r1, y0, y1, c, n = 5) { const o = [], q = (cx, cy, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * PI / 2; o.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c]); } };
  q(r1 - c, y1 - c, 0); q(r0 + c, y1 - c, PI / 2); q(r0 + c, y0 + c, PI); q(r1 - c, y0 + c, PI * 1.5); o.push(o[0].slice()); return o; }
// flat part (x across, y = length around the girth, z = out from the surface) bent around the X axis to radius r; angle 0 = front (+Z), positive = upward
function bend(geo, r, a0 = 0) { const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { const a = a0 + p.getY(i) / r, rr = r + p.getZ(i), ny = n.getY(i), nz = n.getZ(i);
    p.setXYZ(i, p.getX(i), rr * Math.sin(a), rr * Math.cos(a)); n.setXYZ(i, n.getX(i), ny * Math.cos(a) + nz * Math.sin(a), -ny * Math.sin(a) + nz * Math.cos(a)); }
  p.needsUpdate = n.needsUpdate = true; return geo; }
const M = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

// materials of the prop (the names are those of the original material set)
export async function makeMats() {
  const tCan = canisterTex(), tDial = await dialTex(), tWire = wireTex(), tLea = leatherTex();
  return {
    olive: new THREE.MeshStandardMaterial({ map: tCan, roughness: .5, metalness: .05 }),
    oliveFlat: new THREE.MeshStandardMaterial({ color: '#645e42', roughness: .55, metalness: .05 }),
    red: new THREE.MeshStandardMaterial({ color: '#8f3a33', roughness: .46, metalness: .02 }),
    redDark: new THREE.MeshStandardMaterial({ color: '#7a322c', roughness: .55 }),
    brass: new THREE.MeshStandardMaterial({ color: '#a08c60', roughness: .32, metalness: .92 }),
    leather: new THREE.MeshStandardMaterial({ map: tLea, roughness: .82 }),
    leatherFlat: new THREE.MeshStandardMaterial({ color: '#a2764e', roughness: .82 }),
    dial: new THREE.MeshPhysicalMaterial({ map: tDial, roughness: .7, clearcoat: .6, clearcoatRoughness: .12 }),
    ink: new THREE.MeshStandardMaterial({ color: '#201d1e', roughness: .5 }),
    wire: new THREE.MeshStandardMaterial({ map: tWire, roughness: .6 }),
  };
}

export async function build(ctx, { time = [10, 10, 35], parent } = {}) {
  const D = DIM, L = D.LC + 2 * D.DD, G = new THREE.Group(), mat = await makeMats(); G.name = 'bat_bomb';

  // ── CANISTER: capsule (cylinder + flattened domes), a raised seam at both ends of the cylinder, UV v = position along the axis ──
  const can = new THREE.Group(); can.position.y = D.R; G.add(can);
  { const pr = [], h = D.LC / 2, sb = .0035, sw = .008;
    for (let i = 0; i <= 18; i++) { const a = i / 18 * PI / 2; pr.push([D.R * Math.sin(a), -h - D.DD * Math.cos(a)]); }
    pr.push([D.R + sb * .4, -h + .0015], [D.R + sb, -h + .004], [D.R + sb, -h + sw], [D.R, -h + sw + .003]);
    pr.push([D.R, h - sw - .003], [D.R + sb, h - sw], [D.R + sb, h - .004], [D.R + sb * .4, h - .0015]);
    for (let i = 18; i >= 0; i--) { const a = i / 18 * PI / 2; pr.push([D.R * Math.sin(a), h + D.DD * Math.cos(a)]); }
    const g = lathe(pr, 96); g.rotateZ(-PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setY(i, 1 - (p.getX(i) + L / 2) / L);
    can.add(M(g, mat.olive)); }
  // rivets: two rings on the cylinder by the seams + a row of five along the back
  { const rg = new THREE.SphereGeometry(.0075, 12, 6, 0, TAU, 0, PI / 2), N = 22, im = new THREE.InstancedMesh(rg, mat.oliveFlat, N * 2 + 5), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, .7, 1); let k = 0;
    const put = (x, a) => { const n = new THREE.Vector3(0, Math.sin(a), Math.cos(a)); q.setFromUnitVectors(up, n); m4.compose(new THREE.Vector3(x, n.y * (D.R - .0005), n.z * (D.R - .0005)), q, s); im.setMatrixAt(k++, m4); };
    for (const x of [-D.LC / 2 + .024, D.LC / 2 - .024]) for (let i = 0; i < N; i++) put(x, (i + .5) / N * TAU);
    for (let i = 0; i < 5; i++) put(-.05 + i * .025, rad(150));
    im.castShadow = im.receiveShadow = true; can.add(im); }
  // filler: neck + red knurled cap on the right dome
  const capAxis = new THREE.Vector3(Math.cos(D.capA) / D.DD, Math.sin(D.capA) / D.R, 0).normalize(), capBase = new THREE.Vector3(D.LC / 2 + D.DD * Math.cos(D.capA), D.R * Math.sin(D.capA), 0);
  const cap = new THREE.Group(); cap.position.copy(capBase); cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), capAxis); can.add(cap);
  { cap.add(M(lathe([[0, -.02], [.034, -.02], [.034, .012], [.03, .016], [0, .016]], 32), mat.oliveFlat));
    const sh = new THREE.Shape(), T = 22; for (let i = 0; i <= T * 4; i++) { const a = i / (T * 4) * TAU, r = .0415 + .0022 * Math.sign(Math.sin(a * T)) * Math.min(1, Math.abs(Math.sin(a * T)) * 3); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: .036, bevelEnabled: true, bevelThickness: .005, bevelSize: .004, bevelSegments: 3, curveSegments: 4 }); g.rotateX(-PI / 2); g.translate(0, .019, 0);
    cap.add(M(g, mat.red)); cap.add(M(lathe([[0, .0655], [.026, .0655], [.03, .0635], [.03, .06], [0, .06]], 32), mat.redDark)); }
  const capTop = capBase.clone().addScaledVector(capAxis, .066).add(can.position);

  // ── STRAPS: ring (rounded profile) + buckle, tongue with holes, keeper; harness loops at the back ──
  const strapR = D.R + .0008;
  for (const sx of D.strapX) { const sg = new THREE.Group(); sg.position.x = sx; can.add(sg);
    { const g = lathe(rrect(strapR, strapR + D.strapT, -D.strapW / 2, D.strapW / 2, .0035), 96); g.rotateZ(-PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setY(i, (p.getX(i) + D.strapW / 2) / D.strapW); sg.add(M(g, mat.leather)); }
    const rT = strapR + D.strapT + .0005, aB = D.buckleA;
    { // tongue: down from the buckle, rounded tip, 3 holes
      const w = D.strapW * .92, len = .135, sh = new THREE.Shape(), n = 26; sh.moveTo(-w / 2, 0);
      for (let i = 1; i <= n; i++) sh.lineTo(-w / 2, -len * i / n * .86);
      for (let i = 0; i <= 12; i++) { const a = PI + i / 12 * PI; sh.lineTo(Math.cos(a) * w / 2, -len * .86 + Math.sin(a) * len * .14); }
      for (let i = n - 1; i >= 0; i--) sh.lineTo(w / 2, -len * i / n * .86);
      for (const hy of [-.045, -.068, -.091]) { const hp = new THREE.Path(); hp.absarc(0, hy, .0038, 0, TAU, true); sh.holes.push(hp); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: .007, bevelEnabled: true, bevelThickness: .0018, bevelSize: .0018, bevelSegments: 2, curveSegments: 8 });
      g.translate(0, .012, 0); sg.add(M(bend(g, rT, aB), mat.leatherFlat)); }
    { // keeper under the buckle
      const g = new THREE.BoxGeometry(D.strapW + .008, .013, .006, 1, 4, 1); g.translate(0, -.036, .0105); sg.add(M(bend(g, rT, aB), mat.leatherFlat)); }
    { // buckle: brass frame with rounded corners, prong, axle
      const b = new THREE.Group(), rr = rT + .0085; b.position.set(0, rr * Math.sin(aB), rr * Math.cos(aB)); b.rotation.x = -aB; sg.add(b);
      const ow = .074, oh = .058, iw = .05, ih = .034, rc = .012, sh = new THREE.Shape(), rp = (s, w, h, r, hole) => { const x = -w / 2, y = -h / 2;
        s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5); };
      rp(sh, ow, oh, rc); const ho = new THREE.Path(); rp(ho, iw, ih, .006); sh.holes.push(ho);
      const g = new THREE.ExtrudeGeometry(sh, { depth: .005, bevelEnabled: true, bevelThickness: .0028, bevelSize: .0028, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -.0025);
      b.add(M(g, mat.brass));
      const pin = new THREE.CapsuleGeometry(.0034, ih + .014, 4, 10); pin.translate(0, -.002, .0035); b.add(M(pin, mat.brass));
      const ax = new THREE.CapsuleGeometry(.003, iw + .006, 4, 10); ax.rotateZ(PI / 2); ax.translate(0, ih / 2 + .006, .001); b.add(M(ax, mat.brass)); }
    { // harness loop at the back (a bat wears the bomb like a backpack): a leather band arching from the strap up and back to the strap below
      const P = (deg, out) => { const a = rad(deg), r = D.R + out; return new THREE.Vector3(0, r * Math.sin(a), r * Math.cos(a)); };
      const path = new THREE.CatmullRomCurve3([P(118, .004), P(135, .028), P(160, .058), P(186, .07), P(210, .056), P(228, .028), P(240, .004)], false, 'centripetal');
      const sh = new THREE.Shape(), w = .03, t = .0075, c = .003; sh.moveTo(-t / 2 + c, -w / 2); sh.lineTo(t / 2 - c, -w / 2); sh.quadraticCurveTo(t / 2, -w / 2, t / 2, -w / 2 + c); sh.lineTo(t / 2, w / 2 - c); sh.quadraticCurveTo(t / 2, w / 2, t / 2 - c, w / 2); sh.lineTo(-t / 2 + c, w / 2); sh.quadraticCurveTo(-t / 2, w / 2, -t / 2, w / 2 - c); sh.lineTo(-t / 2, -w / 2 + c); sh.quadraticCurveTo(-t / 2, -w / 2, -t / 2 + c, -w / 2);
      sg.add(M(new THREE.ExtrudeGeometry(sh, { steps: 60, bevelEnabled: false, extrudePath: path }), mat.leatherFlat)); }
  }

  // ── ALARM CLOCK: red body (cylinder along Z), brass bezel, dial, hands, bells, hammer, handle, feet, winding key ──
  const ck = new THREE.Group(), cy = 2 * D.R + .04 + D.CLR; ck.position.set(0, cy, 0); G.add(ck);
  const Rk = D.CLR, hd = D.CD / 2;
  { const b = .009, pr = [[0, -hd], [Rk - b, -hd]]; for (let i = 1; i <= 6; i++) { const a = -PI / 2 + i / 6 * PI / 2; pr.push([Rk - b + Math.cos(a) * b, -hd + b + Math.sin(a) * b]); }
    for (let i = 0; i <= 6; i++) { const a = i / 6 * PI / 2; pr.push([Rk - b + Math.cos(a) * b, hd - b + Math.sin(a) * b]); } pr.push([0, hd]);
    const g = lathe(pr, 96); g.rotateX(PI / 2); ck.add(M(g, mat.red)); }
  { // bezel: a narrow brass ring around the dial (a red rim of the body stays visible around it); the profile runs from the outside back over the top inward
    const pr = [[Rk - .022, hd - .002], [Rk - .021, hd + .006], [Rk - .025, hd + .0115], [Rk - .031, hd + .013], [Rk - .036, hd + .0105], [Rk - .039, hd + .005], [Rk - .040, hd + .001]];
    const g = lathe(pr, 96); g.rotateX(PI / 2); ck.add(M(g, mat.brass));
    const d = M(new THREE.CircleGeometry(Rk - .0385, 72), mat.dial, false); d.position.z = hd + .0015; ck.add(d); }
  { // hands (default time 10:10:35)
    const hand = (len, w, tail, m, z, ang) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, -tail); sh.lineTo(-w / 2, len * .55); sh.lineTo(-w * .78, len * .62); sh.lineTo(0, len); sh.lineTo(w * .78, len * .62); sh.lineTo(w / 2, len * .55); sh.lineTo(w / 2, -tail); sh.absarc(0, -tail, w / 2, 0, PI, true);
      const o = M(new THREE.ExtrudeGeometry(sh, { depth: .0022, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0008, bevelSegments: 1 }), m); o.position.z = z; o.rotation.z = -ang; ck.add(o); return o; };
    const [hh, mm, ss] = time, z0 = hd + .004;
    const hH = hand(.056, .0135, .013, mat.ink, z0, ((hh % 12) + mm / 60) / 12 * TAU), hM = hand(.088, .0105, .015, mat.ink, z0 + .004, (mm + ss / 60) / 60 * TAU);
    const sh = new THREE.Shape(); sh.moveTo(-.0021, -.024); sh.lineTo(-.0016, .094); sh.lineTo(.0016, .094); sh.lineTo(.0021, -.024);
    const hS = M(new THREE.ExtrudeGeometry(sh, { depth: .0015, bevelEnabled: false }), mat.red); hS.position.z = z0 + .008; hS.rotation.z = -ss / 60 * TAU; ck.add(hS);
    const hub = M(lathe([[0, 0], [.0095, 0], [.0095, .011], [.007, .0135], [0, .0135]], 24), mat.ink); hub.rotation.x = PI / 2; hub.position.z = z0 - .001; ck.add(hub);
    G.userData.hands = { hH, hM, hS }; }
  // bells + their posts and knobs, hammer, handle
  const knobs = [];
  for (const s of [-1, 1]) { const a = rad(34) * s, dir = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), bl = new THREE.Group(); bl.position.copy(dir).multiplyScalar(Rk + .014); bl.rotation.z = -a; ck.add(bl);
    const rb = .064, h = .047, pr = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * PI / 2; pr.push([rb * Math.sin(t), h * Math.cos(t) + .004]); }
    pr.push([rb + .003, .001], [rb + .0025, -.003], [rb - .004, -.003]); for (let i = 14; i >= 0; i--) { const t = i / 14 * PI / 2; pr.push([(rb - .006) * Math.sin(t), (h - .006) * Math.cos(t) + .004]); }
    bl.add(M(lathe(pr.reverse(), 64), mat.brass));   // profile runs top → rim → inside; reversed so the outer shell faces out
    bl.add(M(new THREE.CylinderGeometry(.006, .008, .03, 16).translate(0, -.006, 0), mat.brass));
    bl.add(M(new THREE.SphereGeometry(.0095, 20, 14).translate(0, h + .011, 0), mat.brass)); bl.add(M(new THREE.CylinderGeometry(.0045, .0045, .012, 12).translate(0, h + .006, 0), mat.brass));
    knobs.push(dir.clone().multiplyScalar(Rk + .014 + h + .013)); }
  { ck.add(M(new THREE.CylinderGeometry(.0042, .0042, .05, 12).translate(0, Rk + .02, 0), mat.brass)); ck.add(M(new THREE.SphereGeometry(.0125, 20, 14).translate(0, Rk + .047, 0), mat.brass));
    ck.add(M(new THREE.CylinderGeometry(.0035, .0035, .05, 10).rotateZ(PI / 2).translate(0, Rk + .047, 0), mat.brass));
    const [kl, kr] = knobs, top = Rk + .118, path = new THREE.CatmullRomCurve3([kl, kl.clone().add(new THREE.Vector3(-.014, .016, 0)), new THREE.Vector3(-.09, top - .02, 0), new THREE.Vector3(0, top, 0), new THREE.Vector3(.09, top - .02, 0), kr.clone().add(new THREE.Vector3(.014, .016, 0)), kr], false, 'centripetal');
    ck.add(M(new THREE.TubeGeometry(path, 80, .0062, 12), mat.brass)); }
  // feet: two brass cones with a ball, standing on the canister between the straps
  for (const s of [-1, 1]) { const a = rad(24) * s, p0 = new THREE.Vector3(Math.sin(a) * (Rk - .004), -Math.cos(a) * (Rk - .004), 0), p1 = new THREE.Vector3(s * .078, -(Rk + .04) + .0105, 0), d = p1.clone().sub(p0), len = d.length();
    const leg = M(new THREE.CylinderGeometry(.0105, .0065, len, 16), mat.brass); leg.position.copy(p0).addScaledVector(d, .5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); ck.add(leg);
    ck.add(M(new THREE.SphereGeometry(.0115, 18, 12).translate(p1.x, p1.y, 0), mat.brass)); }
  { // back: inset plate, brass winding key (butterfly) and two knobs
    const bp = M(lathe([[0, .0], [Rk - .02, .0], [Rk - .017, .003], [Rk - .013, .003], [Rk - .011, -.001]].reverse(), 72), mat.redDark); bp.rotation.x = -PI / 2; bp.position.z = -hd - .0005; ck.add(bp);   // profile reversed: faces outward
    const k = new THREE.Group(); k.position.set(0, -.005, -hd); ck.add(k);
    k.add(M(new THREE.CylinderGeometry(.0055, .0055, .03, 12).rotateX(PI / 2).translate(0, 0, -.015), mat.brass));
    const sh = new THREE.Shape(); sh.absellipse(-.021, 0, .019, .0125, 0, TAU); const s2 = new THREE.Shape(); s2.absellipse(.021, 0, .019, .0125, 0, TAU);
    const wg = new THREE.ExtrudeGeometry([sh, s2], { depth: .004, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 2 }); wg.translate(0, 0, -.034); const wing = M(wg, mat.brass); wing.rotation.z = rad(38); k.add(wing);
    for (const s of [-1, 1]) ck.add(M(new THREE.CylinderGeometry(.008, .008, .014, 14).rotateX(PI / 2).translate(s * .06, .055, -hd - .007), mat.brass)); }

  // ── WIRE: twisted red and white, a coil from the side of the clock to the filler cap ──
  { const S = new THREE.Vector3(Rk * Math.cos(rad(-8)) - .004, cy + Rk * Math.sin(rad(-8)), -.012), E = capTop.clone(), Cm = S.clone().lerp(E, .5).add(new THREE.Vector3(.085, .05, -.01));
    const base = new THREE.QuadraticBezierCurve3(S, Cm, E), up = new THREE.Vector3(0, 0, 1);
    class Curl extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const p = base.getPoint(t), tg = base.getTangent(t), n = new THREE.Vector3().crossVectors(tg, up).normalize(), b = new THREE.Vector3().crossVectors(tg, n).normalize();
      const env = Math.pow(Math.sin(PI * t), .7), a = t * TAU * 4.25, r = .017 * env; return o.copy(p).addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r); } }
    G.add(M(new THREE.TubeGeometry(new Curl(), 360, .0058, 12), mat.wire));
    G.add(M(new THREE.CylinderGeometry(.009, .009, .012, 14).rotateZ(PI / 2).translate(S.x - .002, S.y, S.z), mat.brass)); }

  const hands = G.userData.hands, set = ({ time: [h, m, s] = time } = {}) => { hands.hH.rotation.z = -((h % 12) + m / 60) / 12 * TAU; hands.hM.rotation.z = -(m + s / 60) / 60 * TAU; hands.hS.rotation.z = -s / 60 * TAU; };
  (parent === undefined ? ctx.scene : parent)?.add(G);
  return { group: G, mat, parts: { can, clock: ck, cap }, set };
}

// ── demo: ?m=props/bat_bomb on the sheet stage (world/showcase.js, 'studio' state for a hand prop); views listed in the header ──
// t7–t11 reproduce the original turntable sheet (camera 3.45 m away at +Z, fov 27, aimed at 0.385 m; the prop turns). In the studio they also match the studio of that sheet
// (a fair before/after): no hemisphere fill, the AO radius of its 0.7 m cove.
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const b = await build(ctx, { parent: null }), d = 3.45, ty = .385;
  let S = null; const sheetLight = () => { if (S && ctx.state() === 'studio') { S.hemi.intensity = 0; ctx.post.P.aoRad = .112; } };
  const turn = [[-34, 14], [0, 4], [-90, 4], [148, 14], [-20, 62]].map(([yaw, pitch]) => { const p = pitch * PI / 180;
    return { pos: [0, ty + Math.sin(p) * d, Math.cos(p) * d], look: [0, ty, 0], fov: 27, set: () => { sheetLight(); b.group.rotation.y = yaw * PI / 180; } }; });
  const timer = { pos: [.32, .78, 1.05], look: [0, .64, 0], fov: 30, set: () => b.set({ time: [11, 58, 40] }) };
  S = await showcase(ctx, b.group, { state: 'studio', front: 'z', fit: .8, views: [...turn, timer], onView: () => { b.group.rotation.y = 0; b.set({ time: [10, 10, 35] }); } });
  return S;
}
