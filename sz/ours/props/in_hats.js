// props/in_hats.js (Cons & Coins, on the Segment Zero engine): the three hats of cast/in_topi.js, in_himachali.js and in_farmer.js as things of their own, so that a
// hat comes off and is held: a white cotton topi (a boat cap with its folded band and top crease), a flat wool Himachali cap with its woven band across the front,
// a wide bamboo field hat. Each is hollow (a wall with a thickness, a darker lining), with an ink line round it as on the drawn cast, and the same size and colours
// as the hat drawn on the head (the mkHat numbers times the head's radius). No lettering, no brand, no emblem.
// Frame as props/br_handlamp.js: metres, Y up, origin = the grip: the top of the rim (the fist closes there), the rim across the closed fist (Z), the hat hanging
// from the hand with its opening toward the holder's forward (+X). The part named 'handle' is the stretch of rim under the fist, 3 cm of the hat's edge deep.
//   topiCap(ctx) / himachaliCap(ctx) / farmerHat(ctx) → { group, grips, opens, set({ flat: 0..1 }) }: 0 = hanging from the hand, 1 = level, as worn
//   (props/topi_cap.js, himachali_cap.js and farmer_hat.js give each as `build(ctx)`, for films and tests/cast_fixture ?prop=).
// demo(ctx): ?m=props/in_hats&who=topi|himachali|farmer — the man with the hat on beside the same man holding it; the grip close up; the hat alone, three ways.
import * as M from '../kit/mat.js';
const { THREE } = M;
const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEAD = .26, INK = '#1d1722';
const cloth = (color, map, rough = .92) => new THREE.MeshStandardMaterial({ color, map, roughness: rough, side: THREE.DoubleSide });
const inkM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// a lathed skin between two angles (phi = PI / 2 is +X, the side the hand takes); uv: u = the angle all round, so a weave does not slide between the pieces
function skin(profile, p0 = 0, p1 = TAU) {
  const n = Math.max(3, Math.round(64 * (p1 - p0) / TAU)), g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n, p0, p1 - p0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (p0 + uv.getX(i) * (p1 - p0)) / TAU);
  return g;
}
// frame: the hat is built as worn (its axis +Y, the rim at y = 0, the front +Z) and hung by the rim point on +X
function hang(name, rim, hold = PI / 2) {
  const group = new THREE.Group(); group.name = name; const hat = new THREE.Group(); hat.name = `${name} hat`; group.add(hat);
  const handle = new THREE.Group(); handle.name = 'handle'; const rest = new THREE.Group(); rest.name = `${name} crown`; hat.add(rest, handle);
  const add = (par, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const set = k => { const a = hold * (1 - k); hat.rotation.z = a; hat.position.set(-rim * Math.cos(a), -rim * Math.sin(a), 0); };
  set(0);
  const H = { group, hat, handle, rest, add, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], opens: [], set(p = {}) { if (p.flat != null) set(Math.max(0, Math.min(1, +p.flat))); return H; } };
  return H;
}
// a soft cap: outer wall and lining, a rounded edge, the ink line; the edge of the wall under the fist is the handle
function cap(name, { r0, r1, h, dome, t = .009, edge = .03, sector = .46, deep = 1 }, out, lining, edgeMat) {
  const H = hang(name, r0), top = h + r1 * dome, at = PI / 2;
  const curve = (ra, rb, ya, yb, yt) => [[ra, ya], [rb, yb], ...Array.from({ length: 8 }, (_, i) => { const a = (i + 1) / 8 * PI / 2; return [rb * Math.cos(a), yb + (yt - yb) * Math.sin(a)]; })];
  const lerp = (a, b, u) => a + (b - a) * u, re = lerp(r0, r1, edge / h);
  const squash = g => g.scale(1, 1, deep), roll = (p0, p1) => squash(new THREE.TorusGeometry(r0 - t / 2, t / 2 + .0012, 8, Math.max(6, Math.round(64 * (p1 - p0) / TAU)), p1 - p0).rotateX(PI / 2).rotateY(p1 - PI / 2));
  for (const [par, p0, p1, wallFrom, r] of [[H.handle, at - sector, at + sector, 0, r0], [H.rest, at + sector, at - sector + TAU, 0, r0]]) {
    // the edge strip (0 .. edge) belongs to this piece; what is over it belongs to the crown
    H.add(par, squash(skin([[r, wallFrom], [re, edge]], p0, p1)), edgeMat || out);
    H.add(par, squash(skin([[r - t, wallFrom], [re - t, edge]], p0, p1)), lining);
    H.add(par, roll(p0, p1), edgeMat || out);
    H.add(par, squash(skin([[r + .0045, -.004], [re + .0045, edge]], p0, p1)), inkM);
  }
  H.add(H.rest, squash(skin(curve(re, r1, edge, h, top))), out);
  H.add(H.rest, squash(skin(curve(re - t, r1 - t, edge, h - t, top - t))), lining);
  H.add(H.rest, squash(skin(curve(re + .0045, r1 + .0045, edge, h + .002, top + .0045))), inkM);
  H.dims = { r0, r1, h, top, edge, deep };
  return H;
}
export function himachaliCap() {
  const R = HEAD, r0 = .89 * R, r1 = .95 * R, h = .42 * R;
  const grey = cloth('#8d8a84'), edge = cloth('#77746e'), lin = cloth('#4a4743');
  const H = cap('himachali', { r0, r1, h, dome: .04 }, grey, lin, edge);
  // the woven band across the front: red border, a gold ground, red and green diamonds
  const weave = sheet(512, 64, (c, w, hh) => { c.fillStyle = '#c6303b'; c.fillRect(0, 0, w, hh); c.fillStyle = '#f0bc35'; c.fillRect(0, 12, w, hh - 24);
    for (let i = 0; i < 11; i++) { const x = (i + .5) * w / 11; c.beginPath(); c.moveTo(x - 20, hh / 2); c.lineTo(x, 14); c.lineTo(x + 20, hh / 2); c.lineTo(x, hh - 14); c.closePath(); c.fillStyle = i % 2 ? '#1f7a52' : '#c6303b'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
    c.fillStyle = INK; c.fillRect(0, 0, w, 3); c.fillRect(0, hh - 3, w, 3); });
  const y0 = .033, y1 = .082, rat = y => r0 + (r1 - r0) * y / h + .0058, g = new THREE.LatheGeometry([new THREE.Vector2(rat(y0), y0), new THREE.Vector2(rat(y1), y1)], 48, -1.45, 2.9);
  H.add(H.rest, g, cloth('#ffffff', weave, .85));
  H.add(H.rest, new THREE.TorusGeometry(r1 - .006, .0032, 6, 72).rotateX(PI / 2).translate(0, h + .001, 0), edge);   // the seam round the flat top
  return H;
}
// ── the two hats that are carried level and set down on a stand (the topi and the field hat; the Himachali cap above hangs from the hand) ──
// Their frame is the world frame of a holder who faces +Z: +Y up, +Z the way he faces, +X his left; origin = the grip. The hat is in his right hand.
// HOLDS: where that hand is in the holder's own frame (out = from the body's middle to the hand's side, fwd = the way he faces, up = over the elbow of a hanging upper arm), which way the stretch of hat
// in the fist runs (axis, prop frame) and where the palm looks (palmB: forward, out, up). tests/hat_fixture/film.js and the demo here hold the hats with hatHand().
export const HOLDS = {
  topi: { out: .36, fwd: .27, up: .02, axis: [0, 1, -.16], palmB: [0, -1, 0], poleB: [-.55, .65, -.5] },   // the back end of the cap upright in the fist, the thumb up
  farmer: { out: .6, fwd: .04, up: .02, axis: [0, 0, 1], palmB: [0, 0, -1], poleB: [-.1, .2, -1] },                 // the forearm out to the side, the palm down over the brim
};
export const gripAt = (kind, R6, G, pos, yaw) => { const H = HOLDS[kind], F = V(Math.cos(yaw), 0, Math.sin(yaw)), L = V(Math.sin(yaw), 0, -Math.cos(yaw));
  return V(...pos).addScaledVector(F, H.fwd).addScaledVector(L, -H.out).add(V(0, R6.standY(G) * .972 + G.TL - G.shDrop - G.ua + H.up, 0)); };
export function hatHand(kind, at, yaw) {
  const H = HOLDS[kind], d = V(...H.axis).normalize().applyAxisAngle(V(0, 1, 0), PI / 2 - yaw);
  return { bar: { a: at.clone().addScaledVector(d, -.06), b: at.clone().addScaledVector(d, .06) }, p: at.clone(), kind: 'grip', palmB: H.palmB, poleB: H.poleB };
}

// a woven cloth or cane: the normal map of a drawn height picture (light = high)
function normalOf(canvas, k) {
  const w = canvas.width, h = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, w, h).data, c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), out = ctx.createImageData(w, h), H = (x, y) => src[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = V((H(x - 1, y) - H(x + 1, y)) * k, (H(x, y + 1) - H(x, y - 1)) * k, 1).normalize();
    out.data[i] = (n.x * .5 + .5) * 255; out.data[i + 1] = (n.y * .5 + .5) * 255; out.data[i + 2] = (n.z * .5 + .5) * 255; out.data[i + 3] = 255; }
  ctx.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// a soft stain: round blotches that fade out (sweat, the dirt of hands)
function stain(c, r, n, x0, x1, y0, y1, size, tone) { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = size * (.4 + r()), g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(${tone})`); g.addColorStop(1, 'rgba(120,90,40,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); } }

// a surface of points at(a, b) over a grid, its normals taken over the whole of it, then cut in two (the stretch in the fist and the rest) so that the cut shows no seam
function surface(na, nb, at) {
  const P = [], U = [], C = [], id = (i, j) => i * (nb + 1) + j, quads = [];
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const q = at(i / na, j / nb); P.push(q.p); U.push(q.uv); C.push(q.c ?? 1); }
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) quads.push({ a: (i + .5) / na, b: (j + .5) / nb, v: [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)] });
  const N = P.map(() => V()), e1 = V(), e2 = V();
  for (const q of quads) for (const [x, y, z] of [[q.v[0], q.v[1], q.v[2]], [q.v[0], q.v[2], q.v[3]]]) { const n = e1.subVectors(P[y], P[x]).cross(e2.subVectors(P[z], P[x])); N[x].add(n); N[y].add(n); N[z].add(n); }
  N.forEach(n => n.normalize());
  const mid = P.reduce((a, p) => a.add(p), V()).divideScalar(P.length);
  if (P.reduce((a, p, i) => a + N[i].dot(e1.subVectors(p, mid)), 0) < 0) { quads.forEach(q => q.v.reverse()); N.forEach(n => n.negate()); }   // wound to face outward: the ink line (BackSide) shows round the edge only
  return { quads, P, N, geo(keep = () => true, off = 0) {
    const map = new Map(), pos = [], nor = [], uv = [], col = [], index = [];
    const v = i => { if (!map.has(i)) { map.set(i, map.size); const p = P[i].clone().addScaledVector(N[i], off); pos.push(p.x, p.y, p.z); nor.push(N[i].x, N[i].y, N[i].z); uv.push(...U[i]); col.push(C[i], C[i], C[i]); } return map.get(i); };
    for (const q of quads) if (keep(q.a, q.b)) { const [a, b, c, d] = q.v.map(v); index.push(a, b, c, a, c, d); }
    const g = new THREE.BufferGeometry(); for (const [k, x, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(x, n)); g.setIndex(index); return g; } };
}
function prop(name) {
  const group = new THREE.Group(); group.name = name; const hat = new THREE.Group(); hat.name = `${name} hat`; group.add(hat);
  const handle = new THREE.Group(); handle.name = 'handle'; const rest = new THREE.Group(); rest.name = `${name} crown`; hat.add(rest, handle);
  const add = (par, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const H = { group, hat, handle, rest, add, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], opens: [], set: () => H };
  return H;
}

// the white cotton topi: a boat cap. Long and pointed front and back, a low peak at each end, the band turned up round it with its crease line, the long fold pressed into the top.
export function topiCap() {
  const R = HEAD, L = .89 * R, W = .52 * R, H0 = .54 * R, BAND = .052, T = .008, CUT = -.875;   // half length, half width, height at the middle: as long as the worn cap is wide
  const wide = s => W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s) / .975, 1.5)), 1.15) + .004, high = s => H0 * (1 + .12 * (1 - s * s) + .17 * Math.pow(Math.abs(s), 4)), bandH = s => BAND * (1 + .42 * Math.pow(Math.abs(s), 3));
  const prof = new THREE.SplineCurve([[1, 0], [1.02, .28], [.95, .57], [.79, .83], [.55, .97], [.3, 1], [.1, .99], [0, .975]].map(([x, y]) => new THREE.Vector2(x, y)));
  const zAt = (s, y) => s * L * (.9 + .11 * y / H0);
  const xAt = f => { let lo = 0, hi = .6; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (prof.getPoint(m).y < f) lo = m; else hi = m; } return prof.getPoint(lo).x; };   // the wall's half width (share) at height f
  const weave = (base, more) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), r = rnd(11); g.fillStyle = base; g.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 4) { g.fillStyle = `rgba(150,140,112,${.05 + r() * .05})`; g.fillRect(0, y, 512, 1.6); }
    for (let x = 0; x < 512; x += 4) { g.fillStyle = `rgba(255,255,255,${.2 + r() * .2})`; g.fillRect(x, 0, 1.6, 256); }
    if (more) more(g, r); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const bumps = document.createElement('canvas'); bumps.width = bumps.height = 256;
  { const g = bumps.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 8) for (let x = 0; x < 256; x += 8) { g.fillStyle = (x + y) % 16 ? '#c8c8c8' : '#484848'; g.fillRect(x + 1, y + 1, 6, 6); } }
  const normalMap = normalOf(bumps, 1.6); normalMap.repeat.set(3, 1.5);
  const cotton = map => new THREE.MeshPhysicalMaterial({ map, normalMap, normalScale: new THREE.Vector2(.45, .45), roughness: .93, sheen: .3, sheenRoughness: .7, sheenColor: new THREE.Color('#fff6e4'), vertexColors: true, side: THREE.DoubleSide });
  const body = cotton(weave('#f7f4ea'));
  const band = cotton(weave('#e6dec6', (g, r) => { stain(g, r, 70, 0, 512, 180, 256, 26, '150,120,70,.09'); stain(g, r, 14, 0, 512, 215, 256, 40, '130,100,55,.1');   // the band a sweating head has dulled
    g.strokeStyle = 'rgba(150,135,100,.8)'; g.lineWidth = 2.5; g.setLineDash([9, 6]); for (const y of [40, 226]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } }));
  const lining = cloth('#b9b19c'); lining.vertexColors = true; const fold = cloth('#8f876f'), edge = cloth('#d6cdb3');
  const H = prop('topi'), N = 56, M = 56, S = a => -Math.cos(PI * a), U = b => b * 2 <= 1 ? [1, b * 2] : [-1, 2 - b * 2];
  const point = (a, b, t = 0) => { const s = S(a), [sg, u] = U(b), q = prof.getPoint(u), y = q.y * high(s); return V(sg * Math.max(0, q.x * wide(s) - t), y - t * q.y, zAt(s, y) * (1 - t / L)); };
  const ao = (a, b) => { const [, u] = U(b), y = prof.getPoint(u).y * high(S(a)); return (1 - .12 * Math.exp(-Math.pow((1 - u) / .14, 2))) * (1 - .16 * Math.exp(-Math.pow((y - bandH(S(a)) - .006) / .012, 2))); };   // shade in the top fold and under the turned band
  const out = surface(N, M, (a, b) => ({ p: point(a, b), uv: [a * 2, U(b)[1]], c: ao(a, b) }));
  const inn = surface(N, M, (a, b) => ({ p: point(a, b, T), uv: [a, U(b)[1]], c: 1 - .42 * prof.getPoint(U(b)[1]).y }));   // the hollow is darker the deeper it goes
  const ends = [0, 1].map(a => surface(1, M / 2, (i, j) => ({ p: point(a, i ? 1 - j / 2 : j / 2), uv: [i * .04, j], c: ao(a, j / 2) })));   // the two end seams closed
  // the band: up one side, round the front end, back down the other, round the back end
  const around = b => b < .5 ? [-1 + 4 * b, 1] : [3 - 4 * b, -1];
  const bandAt = (b, c, off) => { const [s0, sg] = around(b), s = Math.sin(s0 * PI / 2), y = c * bandH(s); return V(sg * (xAt(y / high(s)) * wide(s) + off), y, zAt(s, y) + Math.sign(s) * off * Math.pow(Math.abs(s), 8) * .4); };
  const bands = surface(192, 6, (b, c) => ({ p: bandAt(b, c, .0072), uv: [b * 6, c], c: .93 + .07 * c }));
  const sOf = b => Math.sin(around(b)[0] * PI / 2), inFist = a => S(a) <= CUT;
  for (const [par, mine] of [[H.handle, true], [H.rest, false]]) {
    const own = a => inFist(a) === mine;
    H.add(par, out.geo(own), body); H.add(par, inn.geo(own), lining); H.add(par, out.geo(own, .0042), inkM);
    ends.forEach((e, i) => { if ((i === 0) === mine) H.add(par, e.geo(), body); });
    H.add(par, bands.geo(b => (sOf(b) <= CUT) === mine), band);
    // the lines of the folds: the crease at the top of the turned band, its lower edge, and the long fold pressed into the top (no line along the ridges: two rims there read as an open dish)
    const line = (pts, r, mat) => { let run = []; const flush = () => { if (run.length > 1) H.add(par, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run), run.length * 2, r, 6), mat); run = []; };
      for (const [p, s] of pts) { if ((s <= CUT) === mine) run.push(p); else flush(); } flush(); };
    const ring = (c, off) => Array.from({ length: 193 }, (_, i) => [bandAt(i / 192, c, off), sOf(i / 192)]);
    line(ring(1, .0076), .0034, fold); line(ring(0, .0046), .0046, edge);
    line(Array.from({ length: 65 }, (_, i) => { const s = -.98 + 1.96 * i / 64; return [V(0, .977 * high(s) + .0012, zAt(s, .977 * high(s))), s]; }), .0026, fold);
  }
  H.dims = { length: 2 * L, width: 2 * W, height: H0, cut: CUT };
  return H;
}

// the wide bamboo field hat of cast/in_farmer.js: brim 1.42 head radii, crown foot 0.82, crown height 0.46. Built level as worn, the stretch of rim in the fist on +X.
export function farmerHat() {
  const R = HEAD, brim = 1.42 * R, r0 = .82 * R, r1 = .3 * R, h = .46 * R, dome = .6, top = h + r1 * dome, t = .011, inner = brim - .022;
  const picture = (w, hh, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; draw(c.getContext('2d'), w, hh); return c; };
  const tex = c => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; x.anisotropy = 8; return x; };
  // woven cane: over and under strips, the rings that hold them
  const cane = (g, w, hh, spokes, rings) => { g.fillStyle = '#dcb566'; g.fillRect(0, 0, w, hh);
    for (let i = 0; i < spokes; i++) { const x = i / spokes * w; g.strokeStyle = i % 2 ? '#c99c4a' : '#edcf8c'; g.lineWidth = w / spokes * .7; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w / 28, hh); g.moveTo(x, 0); g.lineTo(x - w / 28, hh); g.stroke(); }
    g.strokeStyle = 'rgba(96,62,14,.62)'; g.lineWidth = 3; for (let i = 0; i < spokes; i++) { const x = i / spokes * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w / 28, hh); g.moveTo(x, 0); g.lineTo(x - w / 28, hh); g.stroke(); }
    for (const y of rings) { g.fillStyle = '#8a6020'; g.fillRect(0, y * hh - 4, w, 8); g.fillStyle = '#f2d896'; g.fillRect(0, y * hh - 8, w, 3); } };
  const brimPic = picture(1024, 256, (g, w, hh) => { cane(g, w, hh, 64, [.3, .66]); stain(g, rnd(5), 40, 0, w, 0, 46, 40, '96,62,20,.24'); stain(g, rnd(9), 30, 0, w, hh - 40, hh, 26, '150,120,80,.2'); });   // sweat round the crown, a dusty edge
  const conePic = picture(1024, 256, (g, w, hh) => { cane(g, w, hh, 48, [.36, .7]); stain(g, rnd(7), 50, 0, w, 0, 60, 36, '96,62,20,.26'); });
  const bumps = picture(256, 256, (g) => { g.fillStyle = '#555'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#e0e0e0' : '#9a9a9a'; if ((x + y) % 2) g.fillRect(x * 16 + 2, y * 16, 12, 16); else g.fillRect(x * 16, y * 16 + 2, 16, 12); } });
  const normalMap = normalOf(bumps, 2); normalMap.repeat.set(12, 1);
  const bamboo = map => new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(.7, .7), roughness: .78, vertexColors: true, side: THREE.DoubleSide });
  const straw = bamboo(tex(brimPic)), cone = bamboo(tex(conePic)), under = bamboo(tex(brimPic)), lin = cloth('#8a6a2e'), dark = cloth('#9a7634');
  under.color.set('#c2a878'); lin.vertexColors = true;   // the weave shows under the brim too
  const H = prop('farmer hat'), at = PI / 2, sector = .24;
  // a lathed skin with a shade per ring (AO: under the brim toward the crown, inside the crown toward its top, at the foot of the cone)
  const lathe = (profile, shade, p0 = 0, p1 = TAU) => { const g = skin(profile, p0, p1), n = g.attributes.position.count / profile.length, col = []; for (let i = 0; i < n; i++) for (let j = 0; j < profile.length; j++) col.push(shade[j], shade[j], shade[j]); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; };
  const lip = [[inner, .0035], [brim - .01, .012], [brim, .02]], down = p => p.map(([r, y]) => [r, y - t]);
  const rim = (rad, tube, p0, p1) => new THREE.TorusGeometry(rad, tube, 8, Math.max(8, Math.round(128 * (p1 - p0) / TAU)), p1 - p0).rotateX(PI / 2).rotateY(p1 - PI / 2).translate(0, .016, 0);
  for (const [par, p0, p1] of [[H.handle, at - sector, at + sector], [H.rest, at + sector, at - sector + TAU]]) {
    H.add(par, lathe(lip, [1, 1, 1], p0, p1), straw); H.add(par, lathe(down(lip), [.95, 1, 1], p0, p1), under);
    H.add(par, rim(brim, .0085, p0, p1), dark); H.add(par, rim(brim + .003, .011, p0, p1), inkM);
  }
  const mid = (r0 + inner) / 2;
  H.add(H.rest, lathe([[r0, 0], [mid, .0017], [inner, .0035]], [.74, .96, 1]), straw); H.add(H.rest, lathe([[r0 - t, -t], [mid, .0017 - t], [inner, .0035 - t]], [.52, .82, .95]), under);
  const prof = [[r0, 0], [(r0 + r1) / 2, h / 2], [r1, h], [r1 * .75, h + (top - h) * .66], [0, top]];
  H.add(H.rest, lathe(prof, [.8, 1, 1, 1, 1]), cone);
  H.add(H.rest, lathe(prof.map(([r, y]) => [Math.max(0, r - t), y - t]), [.85, .66, .5, .45, .42]), lin);
  H.add(H.rest, skin([[r0 + .005, .006], [(r0 + r1) / 2 + .0058, h / 2 + .004], [r1 + .006, h + .004], [r1 * .75 + .005, h + (top - h) * .66 + .006], [0, top + .007]]), inkM);
  const hatband = y => r0 + (r1 - r0) * y / h + .0045;
  H.add(H.rest, skin([[hatband(.004), .004], [hatband(.036), .036]]), cloth('#70501f'));   // the dark band round the foot of the crown, as on the worn hat
  H.add(H.rest, new THREE.SphereGeometry(.018, 16, 10).translate(0, top, 0), dark);
  // the frayed edge: split cane ends that stick out past the rim, none where the hand is
  const r = rnd(23), tips = [cloth('#c9a057'), cloth('#a57f3b'), cloth('#e6c67e')];
  for (let i = 0; i < 150; i++) { const phi = r() * TAU, len = .007 + r() * .011, lift = (r() - .45) * .5, away = Math.atan2(Math.sin(phi - at), Math.cos(phi - at)); if (Math.abs(away) < sector + .12) continue;
    const g = new THREE.CylinderGeometry(.0002, .0021, len, 4).rotateZ(-PI / 2 + lift).translate(len / 2, 0, 0).rotateY(phi - PI / 2 + (r() - .5) * .9); H.add(H.rest, g.translate(Math.sin(phi) * (brim + .004), .016 + (r() - .5) * .012, Math.cos(phi) * (brim + .004)), tips[i % 3]); }
  H.dims = { r0, r1, h, top, brim };
  return H;
}

// the hats as they are held: the farmer's brim in the fist and the hat falling away from it by TILT, so that the crown is seen over the fist; the topi's back end in the fist, the cap standing as worn.
export const TILT = .46;
export function heldFarmer(tilt = TILT) {
  const H = farmerHat(), b = H.dims.brim, m = new THREE.Matrix4().makeRotationZ(tilt).multiply(new THREE.Matrix4().makeTranslation(-b, -.006, 0));
  H.hat.traverse(o => { if (o.isMesh) { o.geometry.applyMatrix4(m); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); } });   // baked: the boxes the checks measure stay tight
  H.tilt = tilt; return H;
}
export function heldTopi() {
  const H = topiCap(), y = .105, z = .212;   // the middle of the flat back end, over its half height
  H.hat.traverse(o => { if (o.isMesh) { o.geometry.translate(-.015, -y, z); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); } });
  return H;
}
// a hat in a carrying hand (props/topi_cap.js, himachali_cap.js, farmer_hat.js): the same hat turned round, so that its opening looks away from the holder and the crown hangs behind the
// fist (the other way round the crown stood before the fingers), the rim a finger's depth inside the closed fist.
export const carried = (hat, x = .012) => ctx => { const H = hat(ctx), group = new THREE.Group(); group.name = H.group.name; H.group.rotation.y = PI + .22; H.group.position.set(x, -.014, 0); group.add(H.group); return { ...H, group }; };
export const IN_HATS = { topi: topiCap, himachali: himachaliCap, farmer: farmerHat };

export async function demo(ctx) {
  const R6 = await import('../cast/figure.js'), { CAST_IN, FORMS, exOf } = await import('../cast/cast_in.js');
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' });
  const who = ctx.Q.get('who') || 'topi', on = CAST_IN[who], bare = FORMS[`${who}_bare`];
  if (!on || !bare) throw new Error(`in_hats: no hat for ${who}`);
  if (who !== 'himachali') return demoLevel(ctx, R6, who, on, bare, exOf);
  const a = R6.make(ctx, on), b = R6.make(ctx, bare), H = IN_HATS[who](ctx), lone = IN_HATS[who](ctx); ctx.scene.add(H.group, lone.group);
  const yaw = PI / 2, F = V(0, 0, 1), L = V(1, 0, 0), xa = -.62, xb = .14;
  // the grip: beside the chest, a forearm out from the body, so that the hat hangs clear of it
  const q = V(xb, 0, 0).addScaledVector(L, .43).addScaledVector(F, .17).add(V(0, .98, 0)), yawHat = .62;   // turned so that the outer wall, the band and the crown show, not only the hollow
  H.group.position.copy(q); H.group.rotation.y = yawHat;
  const along = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), H.group.rotation.y);
  const pose = (p, def, x, t, hands) => { const S = R6.stand(p.G, [x, 0, 0], yaw, t, { seed: 2 }); return { ...S, hands, E: R6.expr(exOf(def, 'smile', R6.EX)) }; };
  const arm = { bar: { a: q.clone().addScaledVector(along, -.07), b: q.clone().addScaledVector(along, .07) }, p: q, kind: 'grip', pole: L.clone().multiplyScalar(.9).add(V(0, -.6, 0)).addScaledVector(F, -.35) };
  return { dur: 5, model: lone.group, api: lone, update(t) {
    const k = Math.min(4, Math.floor(t + 1e-6)), held = k < 2;
    a.draw(held ? pose(a, on, xa, t, { L: { a: [.04, .4, -.8] }, R: { a: [.04, .4, -.8] } }) : { on: false }, { t });
    b.draw(held ? pose(b, bare, xb, t, { L: arm, R: { a: [.04, .4, -.8] } }) : { on: false }, { t });
    H.group.visible = held; lone.group.visible = !held;
    if (held) { if (k === 0) ctx.setCam([0, 1.15, 8.2], [0, .93, 0], 24); else ctx.setCam([q.x - .25, 1.15, 3.4], [q.x - .2, q.y - .16, q.z], 24); ctx.setFocus(4, { max: 0 }); }
    else { // alone: level as worn, then seen from under it (the hollow), then as it hangs
      const d = 2.4; lone.set({ flat: k === 4 ? 0 : 1 }); lone.group.position.set(0, .6, 0); lone.group.rotation.set(0, k === 4 ? .62 : -.6, 0); lone.group.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(lone.group), m = bb.getCenter(V());
      if (k === 3) { lone.group.rotation.set(-2.25, -.4, 0, 'YXZ'); lone.group.updateMatrixWorld(true); new THREE.Box3().setFromObject(lone.group).getCenter(m); }
      ctx.setCam([m.x, m.y + d * .32, m.z + d], [m.x, m.y, m.z], 24); ctx.setFocus(d, { max: 0 }); } } };
}

// the topi and the field hat: the man with it on beside the same man holding it (he faces the right of the picture, so that his right hand is the near one); the grip close up; the hat alone: level,
// from under it (the hollow), and from the side
function demoLevel(ctx, R6, who, on, bare, exOf) {
  const a = R6.make(ctx, on), b = R6.make(ctx, bare), held = who === 'farmer' ? heldFarmer() : heldTopi(), lone = who === 'farmer' ? farmerHat() : topiCap(); ctx.scene.add(held.group, lone.group);
  const G = b.G, yaw = who === 'farmer' ? PI / 2 : 0, side = who === 'farmer' ? -.2 : .2, xa = who === 'farmer' ? .88 : -.8, pos = [.02, 0, 0], at = gripAt(who, R6, G, pos, yaw), d = who === 'farmer' ? 4.2 : 2.2;   // the field hat: seen from the front, held out clear of the body; the topi: from the side, its boat profile
  held.group.position.copy(at); if (who !== 'farmer') held.group.position.z -= .015; else held.group.position.y -= .015; held.group.rotation.y = PI / 2 - yaw;
  const rest = { L: { a: [.04, .4, -.8] }, R: { a: [.04, .4, -.8] } };
  const pose = (p, def, at0, yaw0, t, hands) => ({ ...R6.stand(p.G, at0, yaw0, t, { seed: 2 }), hands, E: R6.expr(exOf(def, 'smile', R6.EX)) });
  return { dur: 5, model: lone.group, api: lone, update(t) {
    const k = Math.min(4, Math.floor(t + 1e-6)), two = k < 2;
    a.draw(two ? pose(a, on, [xa, 0, 0], PI / 2, t, rest) : { on: false }, { t });
    b.draw(two ? pose(b, bare, pos, yaw, t, { L: rest.L, R: hatHand(who, at, yaw) }) : { on: false }, { t });
    held.group.visible = two; lone.group.visible = !two;
    if (k === 0) ctx.setCam([0, 1.85, who === 'farmer' ? 11.8 : 10.8], [0, .9, 0], 24); else if (k === 1) ctx.setCam([at.x + side, at.y + .7, at.z + 2.6], [at.x + side, at.y - .08, at.z], 24);
    else { lone.group.position.set(0, .6, 0); lone.group.rotation.set(0, k === 4 ? PI / 2 : .7, 0); if (k === 3) lone.group.rotation.set(-2.25, .5, 0, 'YXZ'); lone.group.updateMatrixWorld(true);
      const m = new THREE.Box3().setFromObject(lone.group).getCenter(V()); ctx.setCam([m.x, m.y + d * (k === 4 ? .08 : .34), m.z + d], [m.x, m.y, m.z], 24); }
    ctx.setFocus(4, { max: 0 }); } };
}
