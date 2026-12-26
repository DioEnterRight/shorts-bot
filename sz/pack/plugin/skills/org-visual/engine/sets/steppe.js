// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/steppe.js: an open steppe in three seasons around a dirt road. The road runs along X (7 m wide: two ruts with track prints, pebbles, straw and a grassy middle,
// mud berms and clods, shallow dips that hold puddles); north of it a raised verge with tall tufts, field flowers and telegraph poles, then a wall of wheat with 12 trampled
// circles (where knocked-out vehicles stand), birch groves, a far windmill and a nearer one with haystacks, a ridge with a village and a church tower, far hills to 5 km;
// south of it a low verge, stubble and a sunflower field. All procedural and seeded, vegetation instanced (cards with cut-out textures, one-sided, facing south).
//   build(ctx, { origin = [0, 0], parent = ctx.scene }) → { group, set({ season, night, t }), anchors, stats, toW(c), P(x, y, z) }
//     season : 'summer' (ripe wheat, sunflowers, dusty road) · 'autumn' (stubble, mud, puddles that mirror the sky, yellow birches, leaves on the ground) · 'night' (= the autumn ground
//              plus the moon disc) · 'frost' (hoar frost, ice with cracks, bare frosted birches, flat snow patches); the light state names steppe_summer, steppe_autumn, steppe_night,
//              steppe_frost work too, so a film can pass its state name. A number 0 = summer, 1 = autumn, 2 = frost blends smoothly in between (colours, roughness, crop height;
//              puddles and leaves rise out of the ground colour, birch leaves switch to frosted twigs at 1.5, snow patches appear from 1.5). night: true/false shows the moon on its own.
//     t      : wind (wheat, grass and sunflowers sway in the vertex shader, the mill sails turn). A pure function of the parameters.
//     anchors: mill, mill2 ([x, y, z] top of the far and of the near windmill), moon (centre of the moon disc), poles [[x, z] …], birches [[x, z] …] (all in the local frame)
//   STEPPE (exported layout, local metres): ROAD, STAND (a vehicle in the middle of the road facing east = the origin), MILL, MILL2, WRECKS (12 circles [x, z, yaw, kind]),
//     COLUMN (vehicles queued on the road west of the stand), LANE_S (south edge of the road where a vehicle drives past). SEASONS = { summer: 0, autumn: 1, night: 1, frost: 2 }.
//   toW([x, y, z, tx, ty, tz, fov], origin) turns a local camera into world coordinates; P(x, y, z, origin) a local point; standCam(c, x) a camera given in the frame of a
//     vehicle standing on the road at x facing east (its front +Z, its right side -X = south) into the local frame.
// Local frame: origin = the centre of the hull of a vehicle standing on the road, X = east (along the road), Y up, ground y = 0. The camera always stands SOUTH of the road (z > 0)
//   and looks north: the cards face south. The group stands at origin [x, z] in the world (default 0, 0).
// Bands across the road (z): < -7.9 wheat with 12 trampled circles (STEPPE.WRECKS, r 4 m) · -8.4…-3.6 north verge (tufts, flowers, telegraph poles at z = -6.5) · -3.6…3.6 road (middle y = 0,
//   ruts at z = ±1.3, berms up to 6 cm) · 3.6…7.6 south verge (uneven grass and weeds up to 25 cm) · 7.6…34 stubble and grass up to 25 cm · > 34 (and from z = 8 for x > 200) sunflowers.
// The detailed band (real tufts and cards) spans x = -172…212; beyond it the ground, crop carpet and horizon carry on to x = -900…1700 and the far hills to 5.3 km.
// Light: the steppe states of world/states_war.js (steppe_summer, steppe_autumn, steppe_night, steppe_frost; shadow window SH_STEPPE, centre it on the shot with ctx.setShadowCenter).
// Materials: every material holds three colours (summer, autumn, frost) and set() blends them; frost adds a faint cold emissive to the cards; water = mirror metal (autumn), cracked ice (frost).
// demo(ctx): sheet stage world/showcase.js in steppe_summer with the library Tiger (props/tiger.js) at the stand for scale. t = 0 low view from the south along the road, 1 drone over the road to the east,
//   2 low from the south-east looking west at the front of the stand, 3 high overview · 4–6 light strip of view 0 (steppe_autumn, steppe_night, steppe_frost) · 7–14 the reference cameras
//   of the original world (before/after): 7 summer, 8 autumn, 9 frost low along the road · 10 summer drone · 11 summer, 12 autumn on the north verge · 13 frost from higher · 14 frost
//   toward the near mill (fov 30) · 15 night toward the moon · 16 frost ice in a dip of the road · 17 autumn puddles in the same dip · 18 the near mill with haystacks in summer.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../kit/mat.js';

// ── layout (local metres; origin = centre of a vehicle standing on the road, road = X axis, east = +X, the camera always south (+Z) looking north) ──
export const STEPPE = {
  ROAD: { z: 0, w: 7.0 },                          // dirt road along X, 7 m wide; south of it a verge and the stubble field (camera side), north of it a verge with telegraph poles and the wheat
  STAND: { x: 0, z: 0, yaw: Math.PI / 2 },         // a vehicle standing in the middle of the road facing east (+X) = the origin of the local frame
  MILL: { x: 1400, z: -260 },                      // far windmill about a mile to the east
  MILL2: { x: 430, z: -95 },                       // nearer windmill with haystacks (a backdrop 450 m east-north-east of the stand)
  // 12 trampled circles (r 4 m) in the wheat where knocked-out vehicles stand: [x, z, yaw, kind]; the first three are close to the road, the first four sit right of a person
  // standing near the stand; kind names the library hull that fits ('t34', 'su85', 'su122')
  WRECKS: [[10.5, -5.2, .6, 'su85'], [16.5, -7.4, -.3, 't34'], [23, -5.8, .9, 'su122'], [31, -11, .2, 't34'], [44, -21, .2, 't34'], [57, -12, -.8, 't34'], [63, -27, .5, 't34'],
    [74, -9, 1.4, 'su85'], [82, -19, -.2, 't34'], [95, -13, .9, 't34'], [104, -28, .3, 't34'], [118, -10, -.6, 'su122']],
  COLUMN: { x0: -14, dx: -11, n: 9 },              // vehicles queued on the road west of the stand: x = x0 + i · dx
  LANE_S: { z: 4.2 } };                            // the south edge of the road, where a vehicle drives past the stand
export const SEASONS = { summer: 0, autumn: 1, night: 1, frost: 2 };
export const toW = (c, origin = [0, 0]) => [c[0] + origin[0], c[1], c[2] + origin[1], c[3] + origin[0], c[4], c[5] + origin[1], c[6]];
export const P = (x, y, z, origin = [0, 0]) => new THREE.Vector3(x + origin[0], y, z + origin[1]);
export const standCam = (c, x = 0) => [x + c[2], c[1], -c[0], x + c[5], c[4], -c[3], c[6]];
const SP = STEPPE;

const { G, rng, fbm, sst, pn, vnoise } = M, PI = Math.PI, TAU = 2 * PI;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, lin3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const range = (a, b, st) => { const o = []; for (let x = a; x < b - 1e-6; x += st) o.push(x); o.push(b); return o; };
const hash = (i, j, s = 0) => { const x = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };

// ── ground textures (brightness about 0.8, the material gives the colour per season) ───────────────────────────────────────────────────────────
const grainT = () => M.memo('steppeGrain', () => M.bake(512, (u, v) => { const n = pn(u, v, 7, 1), f = pn(u, v, 40, 5), s = vnoise(u * 300, v * 300), l = .74 + .16 * n + .12 * f + .08 * s - .12 * sst(.62, .8, pn(u, v, 17, 9)); return [l, l, l, n * .35 + f * .4 + s * .25]; }, { strength: 5 }));
const rowsT = () => M.memo('steppeRows', () => M.bake(512, (u, v) => { const n = pn(u, v, 9, 3), f = pn(u, v, 48, 7), r = Math.sin((v + .012 * (n - .5)) * TAU * 16) * .5 + .5, st = vnoise(u * 240, v * 90), l = .62 + .26 * r * (.6 + .4 * st) + .12 * n + .06 * f; return [l, l, l * .98, r * .55 + st * .25 + f * .2]; }, { strength: 5 }));   // rows of sowing / stubble along the road
const treadT = () => M.memo('steppeTread', () => M.bake(512, (u, v) => { const n = pn(u, v, 12, 2), sm = pn(u, v, 4, 17), l12 = u * 12 + (pn(u, v, 5, 31) - .5) * 1.2 + 12, j = Math.floor(l12) % 12, y = l12 - Math.floor(l12), rid = (1 - sst(.08, .26, Math.min(y, 1 - y))) * (.25 + .75 * hash(j, 0, 21)) * (1 - sst(.5, .72, sm)), l = .7 + .14 * rid + .2 * n - .1 * sm;
  return [l, l, l, .3 + rid * .25 + n * .35, .75 - .25 * sm]; }, { strength: 7, rough: true }));   // track link prints in a rut (cross bars, irregular)
const barkT = () => M.memo('steppeBark', () => M.bake(256, (u, v) => { const j = Math.floor(v * 22), fu = u * 5 + hash(j, 0, 3) * 5, i = Math.floor(fu) % 5, x = fu % 1, y = v * 22 - j, h = hash(i, j, 9), m = h > .55 && Math.abs(x - .5) < .12 + .3 * hash(i, j, 2) && Math.abs(y - .5) < .09 + .25 * hash(i, j, 6) ? 1 : 0, n = pn(u, v, 12, 4), l = (.9 + .1 * n) * (1 - m * .88);
  return [l, l, l * .97, 1 - m * .5]; }, { strength: 2 }));
const iceT = () => M.memo('steppeIce', () => M.bake(256, (u, v) => { let d1 = 9, d2 = 9; const N = 6, cx = Math.floor(u * N), cy = Math.floor(v * N); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = ((cx + a) % N + N) % N, j = ((cy + b) % N + N) % N, d = Math.hypot(u * N - (cx + a + hash(i, j, 1)), v * N - (cy + b + hash(i, j, 2))); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  const cr = 1 - sst(0, .07, d2 - d1), n = pn(u, v, 20, 3); return [1, 1, 1, .5 - cr * .5 + n * .12]; }, { strength: 5 }));   // ice cracks (normal map only)
const rp = (t, tile, o = {}) => { const r = {}; for (const k of ['map', 'normalMap', 'roughnessMap']) if (t[k] && o[k] !== false) { r[k] = t[k].clone(); r[k].needsUpdate = true; r[k].repeat.set(1 / tile, 1 / (o.tileV || tile)); } return r; };

// ── card textures (canvas with alpha; brightness only, the material and the instance give the colour) ───────────────────────────────────────────────────────
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; draw(g, w, h);
  // transparent texels get the average colour of the drawing (else the mipmaps darken to black and small tufts turn black); rows are flipped, because a DataTexture has v = 0 at the bottom
  const s = g.getImageData(0, 0, w, h).data, d = new Uint8ClampedArray(w * h * 4); let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < s.length; i += 4) if (s[i + 3] > 200) { r += s[i]; gg += s[i + 1]; b += s[i + 2]; n++; } r /= n || 1; gg /= n || 1; b /= n || 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = s[i + 3] / 255; d[o] = lerp(r, s[i], a); d[o + 1] = lerp(gg, s[i + 1], a); d[o + 2] = lerp(b, s[i + 2], a); d[o + 3] = s[i + 3]; }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
const shade = (g, w, h, y0, a) => { const gr = g.createLinearGradient(0, h * y0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; };
const grey = (k, r = 1, gg = 1, b = 1) => `rgb(${Math.round(255 * k * r)},${Math.round(255 * k * gg)},${Math.round(255 * k * b)})`;
const wheatTex = () => M.memo('steppecWheat', () => canvasTex(512, 512, (g, w, h) => { const R = rng(11);                    // stalks with ears and awns; darker at the bottom
  for (let i = 0; i < 40; i++) { const x0 = w * (.04 + .92 * R()), top = h * (.05 + .22 * R()), x1 = x0 + (R() - .5) * 70, sh = .7 + .3 * R(), el = h * (.11 + .05 * R());
    g.strokeStyle = grey(sh * .82, 1, .98, .8); g.lineWidth = 5; g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(x0, h * .55, x1, top + el); g.stroke();
    g.lineWidth = 1.6; for (let a = -2; a <= 2; a++) { g.beginPath(); g.moveTo(x1, top + el * .5); g.lineTo(x1 + a * 8, top - 14 - 14 * R()); g.stroke(); }
    g.fillStyle = grey(sh, 1, .95, .78); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x1 + s * 5, top + el * (1 - k / 6), 5, 8.5, s * .35, 0, TAU); g.fill(); } }
  shade(g, w, h, .4, .45); }));
const grassTex = () => M.memo('steppecGrass2', () => canvasTex(256, 256, (g, w, h) => { const R = rng(23);                  // tuft: a dense fan of thin curved blades, light tips (hoar frost whitens them)
  for (let i = 0; i < 46; i++) { const x0 = w * (.34 + .32 * R()), a = (R() - .5) * 1.75, len = h * (.5 + .48 * R()), x1 = x0 + Math.sin(a) * len * .8, y1 = h - Math.cos(a) * len, bw = 4 + 4.5 * R(), mx = x0 + Math.sin(a) * len * .12, my = h - len * .64;
    g.fillStyle = grey(.74 + .26 * R(), .96, 1, .9); g.beginPath(); g.moveTo(x0 - bw, h); g.quadraticCurveTo(mx - bw * .6, my, x1, y1); g.quadraticCurveTo(mx + bw * .6, my, x0 + bw, h); g.fill(); }
  shade(g, w, h, .3, .4); }));
const stubTex = () => M.memo('steppecStub', () => canvasTex(256, 64, (g, w, h) => { const R = rng(31);                      // a row of stubble: short cut stalks
  for (let i = 0; i < 46; i++) { const x = w * R(), t = h * (.05 + .6 * R()), k = .7 + .3 * R(); g.strokeStyle = grey(k, 1, .97, .82); g.lineWidth = 3 + 2 * R(); g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + (R() - .5) * 10, t); g.stroke(); }
  shade(g, w, h, .2, .65); }));
const headTex = () => M.memo('steppecHead', () => canvasTex(128, 128, (g, w) => { const c = w / 2;                          // sunflower: petals and a dark centre
  for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) { const a = (i + k * .5) / 17 * TAU; g.save(); g.translate(c, c); g.rotate(a); g.fillStyle = k ? '#f6c81e' : '#e8a50e'; g.beginPath(); g.ellipse(0, -c * (.62 - k * .05), c * .13, c * .34, 0, 0, TAU); g.fill(); g.restore(); }
  g.fillStyle = '#4a2f14'; g.beginPath(); g.arc(c, c, c * .42, 0, TAU); g.fill(); g.fillStyle = '#6e4a1c'; g.beginPath(); g.arc(c, c, c * .26, 0, TAU); g.fill(); }));
const stemTex = () => M.memo('steppecStem', () => canvasTex(128, 256, (g, w, h) => { const R = rng(41); g.strokeStyle = '#5c8a2c'; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2 + 6, h / 2, w / 2, 8); g.stroke();   // stem with big leaves
  for (let i = 0; i < 7; i++) { const y = h * (.2 + .7 * i / 7), s = i % 2 ? 1 : -1, l = w * (.3 + .14 * R()); g.save(); g.translate(w / 2, y); g.rotate(s * (.35 + .3 * R())); g.fillStyle = i % 3 ? '#5f9230' : '#4b7a26'; g.beginPath(); g.ellipse(s * l * .55, 0, l * .58, l * .3, 0, 0, TAU); g.fill(); g.restore(); }
  shade(g, w, h, .3, .45); }));
const leafTex = () => M.memo('steppecLeaf', () => canvasTex(256, 256, (g, w, h) => { const R = rng(53);                     // a clump of small birch leaves with gaps
  for (let i = 0; i < 150; i++) { const a = R() * TAU, r = Math.sqrt(R()) * w * .47, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r * .95; if (vnoise(x * .035, y * .035) < .34) continue;
    g.save(); g.translate(x, y); g.rotate(R() * TAU); g.fillStyle = grey(.6 + .4 * R(), .97, 1, .88); g.beginPath(); g.ellipse(0, 0, 11, 7, 0, 0, TAU); g.fill(); g.restore(); } }));
const twigTex = () => M.memo('steppecTwig', () => canvasTex(256, 256, (g, w, h) => { const R = rng(67), br = (x, y, a, len, wd, d) => { const x1 = x + Math.cos(a) * len, y1 = y - Math.sin(a) * len; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();   // bare frosted twigs (the trunk is at the left edge)
    if (d > 0) for (let k = 0; k < 3; k++) { const f = .3 + .6 * R(); br(x + (x1 - x) * f, y + (y1 - y) * f, a + (R() - .5) * 1.5 - .12, len * (.42 + .25 * R()), Math.max(1.6, wd * .6), d - 1); } };
  g.strokeStyle = '#ffffff'; for (let i = 0; i < 4; i++) br(0, h * (.35 + .5 * R()), .1 + .75 * R(), w * (.55 + .35 * R()), 5, 3); }));
const flowerTex = (kind) => M.memo('steppecFl' + kind, () => canvasTex(64, 192, (g, w, h) => { const c = w / 2, r = w * .42;     // field flower on a stem: 0 poppy, 1 cornflower, 2 daisy
  g.strokeStyle = '#5a8a30'; g.lineWidth = 4; g.beginPath(); g.moveTo(c, h); g.quadraticCurveTo(c + 5, h * .6, c, r); g.stroke();
  if (kind === 0) { g.fillStyle = '#d5261c'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(c + Math.cos(i * PI / 2) * r * .42, r + Math.sin(i * PI / 2) * r * .42, r * .58, r * .58, 0, 0, TAU); g.fill(); } g.fillStyle = '#1c1414'; g.beginPath(); g.arc(c, r, r * .24, 0, TAU); g.fill(); }
  else { g.fillStyle = kind === 1 ? '#3f5fd0' : '#f6f4ea'; for (let i = 0; i < 11; i++) { g.save(); g.translate(c, r); g.rotate(i / 11 * TAU); g.beginPath(); g.ellipse(0, -r * .58, r * .17, r * .42, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = kind === 1 ? '#2a3a8c' : '#e8b820'; g.beginPath(); g.arc(c, r, r * .27, 0, TAU); g.fill(); } }));

// ── shapes ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// strip along X: rows = stations x, prof(x) → [[z, y, k | [r, g, b]], …] (z increasing); UV = metres (x, -z), vertex colour = multiplier
function sweep(xs, prof) { const pos = [], col = [], uv = [], idx = []; let nc = 0;
  xs.forEach((x, i) => { const p = prof(x); nc = p.length; p.forEach(([z, y, k], j) => { pos.push(x, y, z); uv.push(x, -z); if (k.length) col.push(k[0], k[1], k[2]); else col.push(k, k, k); if (i < xs.length - 1 && j < nc - 1) { const a = i * nc + j; idx.push(a, a + 1, a + nc, a + 1, a + nc + 1, a + nc); } }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// height field over a grid xs × zs: f(x, z) → [y, r, g, b]
function field(xs, zs, f) { const pos = [], col = [], uv = [], idx = [], nz = zs.length;
  xs.forEach((x, i) => zs.forEach((z, j) => { const q = f(x, z); pos.push(x, q[0], z); uv.push(x, -z); col.push(q[1], q[2], q[3]); if (i < xs.length - 1 && j < nz - 1) { const a = i * nz + j; idx.push(a, a + 1, a + nz, a + 1, a + nz + 1, a + nz); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// vegetation card: bottom at y = 0, width and height 1, normal slightly up and to the south (light follows the mass, not the card); n = 1 single, 2 crossed, 3 fan of three
function card(n = 1) { const one = a => { const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, .5, .866); return g.rotateY(a); }; return n === 1 ? one(0) : G.merge((n === 2 ? [.95, -.95] : [1.05, 0, -1.05]).map(one)); }
// lumpy sphere (crown, shrub, haystack): vertex colour = shading from bottom to top
function blobG(det, seed = 3) { const ico = new THREE.IcosahedronGeometry(1, det); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const g = mergeVertices(ico), p = g.attributes.position, vc = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 1.5 * (fbm(x * 2.6 + seed, y * 2.6 + z * 1.9 + 5, 3) - .44), sh = (.45 + .55 * sst(-.6, .9, y)) * (.75 + .5 * sst(.8, 1.25, k)); p.setXYZ(i, x * k, y * k * (y < 0 ? .7 : 1), z * k); vc.set([sh, sh, sh], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(vc, 3)); g.computeVertexNormals(); return g; }

// ── shape of the road (local coordinates) ──────────────────────────────────────────────────────────────────────────────────
const XS = [...range(-900, -180, 12), ...range(-179.55, 215, .45).slice(0, -1), ...range(215, 1700, 12)];            // stations: a dense grid in the band where cameras travel
const NEAR = [-172, 212];                                                                                           // band where the real tufts and cards stand
const wob = x => .07 * Math.sin(x * .21 + 1.3) + .05 * Math.sin(x * .57 + .4);                                       // sideways wobble of the ruts
const bermN = (x, s) => clamp(.5 + 1.1 * (fbm(x * .33 + s * 7.7, s + 2.2, 2) - .35), .15, 1.3);                       // berm height along the road (0.15–1.3 × base)
const DIPS = [[6.5, 15.5], [33, 39], [58, 70], [-31, -22], [96, 104], [128, 141], [-78, -66], [-118, -108], [168, 180]];   // stretches where the middle of the road dips: wide puddles across both ruts in autumn
const dip = x => { let d = 0; for (const [a, b] of DIPS) d = Math.max(d, sst(a - 1.5, a + 1, x) * (1 - sst(b - 1, b + 1.5, x))); return d; };
const lipY = x => .012 - .018 * dip(x), RUT = 1.3;
const vergeN = (x, z) => { const f = sst(3.6, 5, -z) * (1 - .55 * sst(7.2, 8.4, -z)); return .02 + f * (.095 + .035 * (fbm(x * .45 + 3, z * .9 + 1, 2) - .5) * 2); };   // north verge: a gentle bank up to 14 cm
const fieldEdge = x => -7.9 + .3 * Math.sin(x * .31) + .25 * Math.sin(x * .83 + 2);                                    // edge of the wheat
const wreckD = (x, z) => { let d = 99; for (const w of SP.WRECKS) d = Math.min(d, Math.hypot(x - w[0], z - w[1])); return d; };
const M2 = [SP.MILL2.x, SP.MILL2.z];                                                                                              // the second, nearer mill (a backdrop 450 m east-north-east of the stand)
const lodge = (x, z) => 1 - .38 * sst(.66, .8, fbm(x / 11 + 5, z / 11 + 2, 3)), clearM = (x, z) => sst(12, 16, Math.hypot(x - M2[0], z - M2[1]));
// where wheat stalks stand (0–1): not in front of the field edge, not in the trampled circles around the wrecks (r 4 m, from STEPPE.WRECKS) and not on the clearing at the near mill; lodged patches lower
const wheatH = (x, z) => sst(0, .25, fieldEdge(x) - z) * sst(3.7, 4.2, wreckD(x, z)) * clearM(x, z) * lodge(x, z);
// the carpet under the ears starts 1–1.8 m behind the field edge and behind the circle edges, so the wall of stalks hides its sloping side
const carpetH = (x, z) => sst(1, 1.8, fieldEdge(x) - z) * sst(4.7, 5.5, wreckD(x, z)) * clearM(x, z) * lodge(x, z);

export async function build(ctx, { origin = [0, 0], parent = ctx.scene } = {}) {
  const group = new THREE.Group(); group.position.set(origin[0], 0, origin[1]); parent?.add(group);
  const SE = [], U = { uT: { value: 0 }, uAmp: { value: 1 } }, R = rng(670), o3 = new THREE.Object3D(), c3 = new THREE.Color();
  // ── season: every material has three colours (summer, autumn, frost), some also three roughness values; set() blends them linearly ──
  const tri = (a, b, c) => k => k < 1 ? lerp(a, b, k) : lerp(b, c, k - 1);
  const c3f = (a, b, c) => { const A = [a, b, c].map(lin3); return k => { const i = k < 1 ? 0 : 1, u = k - i; return [0, 1, 2].map(j => lerp(A[i][j], A[i + 1][j], u)); }; };
  const col = (m, a, b, c) => { const f = c3f(a, b, c); SE.push(k => m.color.setRGB(...f(k))); return m; };
  const rough = (m, a, b, c) => { const f = tri(a, b, c); SE.push(k => { m.roughness = f(k); }); return m; };
  const frost = (m, a) => { SE.push(k => { m.emissive.setRGB(.8, .86, 1).multiplyScalar(a * clamp(k - 1, 0, 1)); }); return m; };
  const scaleY = (o, a, b, c) => { const f = tri(a, b, c); SE.push(k => { o.scale.y = f(k); }); return o; };
  const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, envMapIntensity: .6, ...o });
  const add = (g, m, cast = false) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  // wind: a card leans along its local X by the square of its height; phase from the instance position, strength uAmp drops with frost
  const windy = (m, amp) => { m.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.uniforms.uAmp = U.uAmp;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;\nuniform float uAmp;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        { vec3 ip = instanceMatrix[3].xyz; float wv = sin(uT * 1.7 + ip.x * .33 + ip.z * .21) * .6 + sin(uT * 3.1 + ip.x * .9 + ip.z * .5) * .4; transformed.x += wv * ${amp.toFixed(3)} * uAmp * position.y * position.y; }
      #endif`); };
    m.customProgramCacheKey = () => 'stWind' + amp; return m; };
  const cardMat = (tex, { amp = 0, test = .28, side = THREE.FrontSide } = {}) => { const m = std({ map: tex, alphaTest: test, side, roughness: .9, envMapIntensity: .5 }); return amp && !ctx.Q.has('nowind') ? windy(m, amp) : m; };
  // instances: item = [x, y, z, ry, scale xz, scale y, r, g, b]; instM = ready matrices and colours
  const inst = (geo, mat, list, cast = false) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => { o3.position.set(q[0], q[1], q[2]); o3.rotation.set(0, q[3], 0); o3.scale.set(q[4], q[5], q[4]); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); im.setColorAt(i, c3.setRGB(q[6], q[7], q[8])); }); im.castShadow = cast; im.receiveShadow = true; group.add(im); return im; };
  const instM = (geo, mat, ms, cs, cast = false) => { const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c3.setRGB(cs[i][0], cs[i][1], cs[i][2])); }); im.castShadow = cast; im.receiveShadow = true; group.add(im); return im; };
  const strat = (x0, x1, z0, z1, cell, fn) => { for (let x = x0; x < x1; x += cell) for (let z = z0; z < z1; z += cell) fn(x + R() * cell, z + R() * cell); };
  const gT = grainT(), rT = rowsT();

  // ── ground into the distance: meadow with a mosaic of fields (vertex colour = multiplier), lies under everything else ──
  const ax = []; for (let i = -40; i <= 40; i++) { const s = i / 40, a = Math.abs(s); ax.push(Math.sign(s) * (a * 240 + Math.pow(a, 3) * 5200)); }
  add(field(ax, ax, (x, z) => { const f = fbm(x / 160 + 3, z / 160 + 7, 3), hf = hash(Math.floor((x * .92 + z * .38) / 210), Math.floor((z * .92 - x * .38) / 130), 5), far = sst(120, 420, Math.hypot(x, z)), k = .82 + .36 * f, c = hf > .66 ? [1.3, 1.12, .62] : hf < .2 ? [.72, .9, .7] : hf < .36 ? [1.05, .8, .55] : [1, 1, 1];
    return [-.03, lerp(1, c[0], far) * k, lerp(1, c[1], far) * k, lerp(1, c[2], far) * k]; }), col(std({ vertexColors: true, ...rp(gT, 9), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), '#7f9648', '#8a7d4c', '#d3d9e0'));

  // ── road: middle and shoulders (one mesh) + two ruts (a second mesh with its own colour and gloss). Middle y = 0, berms at most 5.8 cm, a shallow bowl for puddles in the DIPS ──
  const kRoad = (x, z) => .86 + .22 * fbm(x * .22 + 9, z * .8 + 3, 2);
  const shoulder = s => x => { const w = wob(x), bh = Math.min(.058, .045 * bermN(x, s + 2)) * (1 - .6 * dip(x)), q = [[s * 1.72 + w, lipY(x)], [s * 1.98 + w, bh], [s * 2.5 + w * .5, .008], [s * 3.2, .012], [s * 3.6, .02]].map(([z, y]) => [z, y, kRoad(x, z)]); return s > 0 ? q : q.reverse(); };
  const centre = x => { const w = wob(x), d = dip(x), lp = lipY(x), b1 = Math.min(.058, .04 * bermN(x, 1)) * (1 - d) - .01 * d, b2 = Math.min(.058, .04 * bermN(x, 2)) * (1 - d) - .01 * d, m = .016 * (1 - d) - .012 * d; return [[-.88, lp], [-.62, b1], [-.3, m], [0, -.014 * d], [.3, m], [.62, b2], [.88, lp]].map(([z, y]) => [z + w, y, kRoad(x, z) * (1.1 - .12 * Math.abs(z))]); };
  const rutP = s => x => { const w = wob(x), lp = lipY(x), k = .85 + .3 * fbm(x * .4 + s * 5, 1.7, 2); return [[-.42, lp], [-.31, -.012], [0, -.018], [.31, -.012], [.42, lp]].map(([dz, y]) => [s * RUT + dz + w, y, k]); };
  // map of marks on the road (40 × 8 m): winding pairs of old ruts, patches, light pebbles; the fine grain comes from the normal map
  const marksT = M.memo('steppeMarks', () => M.bake(512, (u, v) => { const x = u * 40, z = (v < .5 ? -v : 1 - v) * 8, n = pn(u, v, 6, 3), f = pn(u, v, 30, 8); let tr = 0;
    for (const [A, kf, ph, gz] of [[.9, 1, .7, 1.25], [.6, 2, 2.9, 1.15], [1.3, 1, 4.4, 1.3]]) { const c = A * Math.sin(TAU * kf * u + ph); for (const s of [-1, 1]) tr = Math.max(tr, 1 - sst(.16, .3, Math.abs(z - c - s * gz))); }
    const st = sst(.93, .97, vnoise(x * 9, z * 9)), l = (.9 + .14 * (n - .5) + .1 * (f - .5)) * (1 - .2 * tr * (.6 + .6 * f)) + st * .2; return [l, l * .99, l * .97, .5]; }, { strength: .1 }).map); marksT.repeat.set(1 / 40, 1 / 8);
  add(G.merge([sweep(XS, shoulder(-1)), sweep(XS, centre), sweep(XS, shoulder(1))]), col(rough(std({ vertexColors: true, map: marksT, normalMap: rp(gT, 2.6).normalMap, envMapIntensity: .7 }), .95, .5, .85), '#ad8c62', '#46301f', '#6f6468'));
  const rutM = col(rough(std({ vertexColors: true, ...rp(treadT(), 2.064, { tileV: .9 }), envMapIntensity: .9 }), 1.25, .38, .7), '#9d7d55', '#2b1e15', '#544a50'), rutF = c3f('#9d7d55', '#2b1e15', '#544a50');
  add(G.merge([sweep(XS, rutP(-1)), sweep(XS, rutP(1))]), rutM); SE.push(k => rutM.normalScale.setScalar(tri(.3, .7, .7)(k)));
  // grassy middle between the ruts (olive in summer, it merges with the road in autumn and frost)
  add(sweep(XS, x => centre(x).slice(1, 6).map(([z, y, k], j) => [z, y + .004, k * (j === 0 || j === 4 ? .9 : 1.05)])), col(std({ vertexColors: true, ...rp(gT, 1.3) }), '#a08e5e', '#46301f', '#6f6468'));
  // mud berms squeezed out of the ruts (outside the wheel track): low dusty ridges in summer, up to 15 cm from autumn; the south berm is narrower, vehicles drive along the south edge (LANE_S)
  const XS2 = XS.filter((x, i) => i % 2 === 0 || i === XS.length - 1), bo = (x, s) => Math.min(1, sst(.32, .7, fbm(x * .23 + s * 13, 5.5, 2)) * (1 - .7 * dip(x)) * (.6 + .5 * fbm(x * 1.3 + s * 3, 8.2, 2)));
  const mudB = s => x => { const w = wob(x), b = bo(x, s), q = (s < 0 ? [[2.02, -.012], [2.25, .1 * b], [2.5, .135 * b], [2.8, .07 * b], [3.08, -.012]] : [[2.02, -.012], [2.15, .09 * b], [2.36, .13 * b], [2.56, .07 * b], [2.72, -.012]]).map(([z, y]) => [s * z + w * (z < 2.6 ? 1 : .5), y + .012, .85 + .3 * fbm(x * .6 + z, s + 4, 2)]); return s > 0 ? q : q.reverse(); };
  scaleY(add(G.merge([sweep(XS2, mudB(-1)), sweep(XS2, mudB(1))]), col(rough(std({ vertexColors: true, ...rp(gT, 1.9), envMapIntensity: .8 }), .95, .45, .8), '#b39368', '#3b291b', '#9f99a6'), true), .22, 1, 1);
  // mud clods: at the berms and on the shoulders up to 13 cm, only small ones in the wheel track (up to 5 cm); low lumps in summer. Pebbles and straw on the road
  const lump = new THREE.IcosahedronGeometry(1, 0), lp = lump.attributes.position; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i), k = .75 + .5 * hash(Math.round(x * 7), Math.round(y * 7 + z * 13), 3); lp.setXYZ(i, x * k, Math.max(-.2, y * k * .75), z * k); } lump.computeVertexNormals();
  const clod = [], peb = [], stw = [];
  for (let i = 0; i < 2300; i++) { const x = lerp(NEAR[0], NEAR[1], R()), s = R() < .5 ? -1 : 1, on = R() < .3, z = on ? s * (.15 + .65 * R()) + wob(x) : s * (s < 0 ? 2.05 + 1.4 * R() : 2.05 + .65 * R()), r = on ? .012 + .02 * R() : .025 + .065 * R() * R(), k = .8 + .4 * R(); if (!(on && dip(x) > .4)) clod.push([x, (on ? .012 : .02) + r * .2, z, R() * TAU, r * (1 + .5 * R()), r, k, k, k]); }
  scaleY(inst(lump, col(rough(std({ ...rp(gT, .6), envMapIntensity: .8 }), .95, .45, .8), '#a58762', '#3a281a', '#b9bcc6'), clod, true), .35, 1, 1);
  for (let i = 0; i < 2600; i++) { const x = lerp(NEAR[0], NEAR[1], R()), z = (R() - .5) * 7.4, r = .01 + .02 * R() * R(), k = .7 + .5 * R(); if (Math.abs(Math.abs(z - wob(x)) - RUT) > .4) peb.push([x, .012 + r * .3, z, R() * TAU, r * (1 + .6 * R()), r * .7, k, k * .97, k * .9]); }
  inst(new THREE.OctahedronGeometry(1, 0), col(rough(std({ envMapIntensity: .7 }), .8, .4, .7), '#b9ad98', '#5a4e44', '#c9ccd4'), peb);
  for (let i = 0; i < 1500; i++) { const x = lerp(NEAR[0], NEAR[1], R()), z = -3.4 + 10.6 * R() * (R() < .5 ? R() : 1), k = .8 + .35 * R(); stw.push([x, (Math.abs(z) < 3.6 ? .03 : .036) + .01 * R(), z, R() * PI, .14 + .28 * R(), 1, k, k * .93, k * .62]); }
  inst(new THREE.PlaneGeometry(1, .05).rotateX(-PI / 2), col(std({ roughness: .8 }), '#dcc06a', '#6e5a3a', '#ddd9cc'), stw);
  // puddles (from season 0.5 they rise out of the rut colour, mirror the sky in autumn, ice with cracks in frost): strips in the ruts and wide sheets in the dips
  const wp = [], wu = [], wi = [], strip = (x0, x1, zc, hw, y) => { const n = Math.ceil((x1 - x0) / .45), k0 = wp.length / 3; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), c = zc(x), h = hw(x, i / n); wp.push(x, y, c - h, x, y, c + h); wu.push(x / 1.6, (c - h) / 1.6, x / 1.6, (c + h) / 1.6); if (i < n) { const a = k0 + i * 2; wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } };
  for (const s of [-1, 1]) { let x = -300 + R() * 6; while (x < 380) { const len = 5 + 16 * R(), ph = R() * 9; if (dip(x) < .05 && dip(x + len) < .05) strip(x, x + len, q => s * RUT + wob(q), (q, f) => .31 * Math.pow(Math.sin(PI * f), .4) * (.7 + .45 * fbm(q * .9 + ph, 2.1, 2)), -.0058); x += len + 1 + 4 * R(); } }
  for (const [a, b] of DIPS) { const ph = R() * 9; strip(a - 1, b + 1, q => wob(q) + .12 * Math.sin(q * .7 + ph), (q, f) => 1.86 * Math.pow(Math.sin(PI * f), .35) * (.8 + .3 * fbm(q * .6 + ph, 5.3, 2)), -.0042); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
  const wm = std({ envMapIntensity: 1.4, normalMap: iceT().normalMap, normalScale: new THREE.Vector2(0, 0) }), water = add(wg, wm), wCol = lin3('#5a5f66'), iceC = lin3('#b4c2d2');
  SE.push(k => { water.visible = k > .5; const u = sst(.5, .95, k), v = clamp(k - 1, 0, 1), rc = rutF(k); wm.color.setRGB(...[0, 1, 2].map(j => lerp(lerp(rc[j], wCol[j], u), iceC[j], v))); wm.metalness = lerp(u, .3, v); wm.roughness = lerp(lerp(.7, .04, u), .2, v); wm.normalScale.setScalar(v * .9); });

  // ── verges and the south field: the north verge is a gentle bank (poles, tufts, flowers), the south band 3.6–7.6 m is low and flat, stubble beyond ──
  const kV = (x, z) => .72 + .56 * fbm(x * .13 + 4, z * .3 + 8, 3);
  add(G.merge([sweep(XS, x => [-8.4, -7.4, -6.2, -5, -4.2, -3.6].map(z => [z, vergeN(x, z), kV(x, z) * (1 - .15 * sst(4.4, 3.6, -z))])), sweep(XS, x => [3.6, 4.3, 5.2, 6.2, 7.6].map(z => [z, .02, kV(x, z) * (1 - .15 * sst(4.4, 3.6, z))]))]),
    col(std({ vertexColors: true, ...rp(gT, 1.7) }), '#56702f', '#665a34', '#c9cdd4'));
  add(sweep(XS.filter((x, i) => i % 3 === 0 || i === XS.length - 1), x => [7.6, 10, 14, 20, 27, 34].map(z => [z, .02, kV(x, z)])), col(std({ vertexColors: true, ...rp(rT, 3) }), '#b9a352', '#94834a', '#d6dae0'));

  // ── wheat: carpet (height field, drops to stubble in autumn) + cards of stalks up to 46 m from the road; trampled straw in the circles ──
  const WX = [...range(-900, -176.4, 30), ...range(-175.5, 214, .9).slice(0, -1), ...range(214, 1700, 30)], WZ = [...range(-320, -66, 22), ...range(-50.8, -7.6, .9)];
  const carpetM = col(std({ vertexColors: true, ...rp(rT, 2.2), roughness: .9 }), '#cfa53e', '#8f7d48', '#d6d9de');
  scaleY(add(field(WX, WZ, (x, z) => { const hn = carpetH(x, z) * sst(-320, -298, z) * sst(-900, -870, x) * (1 - sst(1670, 1700, x)), H = lerp(.84, .56, sst(-62, -44, z)) * (.9 + .2 * fbm(x / 5 + 1, z / 5 + 9, 2)), k = (.8 + .34 * fbm(x / 8 + 7, z / 8 + 3, 3)) * (.72 + .28 * hn), tr = 1 - sst(4.2, 5.5, wreckD(x, z));
    return [.03 + H * hn, k * lerp(1, .8, tr), k * lerp(1, .68, tr), k * lerp(1, .5, tr)]; }), carpetM, true), 1, .22, .22);
  const wheat = [], wc = (x, z, s, th = .55) => { if (wheatH(x, z) > th) { const k = .8 + .32 * R(), t = R(); wheat.push([x, .02, z, (R() - .5) * .9, s * (1 + .35 * R()), .9 + .22 * R(), k * (1 + .06 * t), k, k * (1 - .1 * t)]); } };
  strat(NEAR[0], NEAR[1], -22, -8.2, .4, (x, z) => wc(x, z, 1)); strat(NEAR[0], NEAR[1], -46, -22, .8, (x, z) => wc(x, z, 1.3));
  // wall of stalks: three dense rows right at the field edge, denser first two metres and rings around the trampled circles (the carpet starts only behind them)
  for (let x = NEAR[0]; x < NEAR[1]; x += .3) for (let r = 0; r < 3; r++) wc(x + R() * .3, fieldEdge(x) - .1 - r * .26 - R() * .1, .9, .3);
  strat(NEAR[0], NEAR[1], -10.2, -7.4, .3, (x, z) => { const d = fieldEdge(x) - z; if (d > .8 && d < 2.2) wc(x, z, 1); });
  for (const w of SP.WRECKS) if (w[0] > NEAR[0] && w[0] < NEAR[1]) for (let r = 0; r < 3; r++) for (let a = 0; a < TAU; a += .07) { const q = 4.25 + r * .28 + R() * .1; wc(w[0] + Math.cos(a) * q, w[1] + Math.sin(a) * q, .9, .3); }
  scaleY(inst(card(), frost(col(cardMat(wheatTex(), { amp: .06, test: .25 }), '#e6c257', '#b8a05c', '#f6f7fa'), .3), wheat, true), 1, .19, .19);
  const straw = []; for (const w of SP.WRECKS) for (let i = 0; i < 70; i++) { const a = R() * TAU, r = 3.9 * Math.sqrt(R()), k = .75 + .4 * R(); straw.push([w[0] + Math.cos(a) * r, .05 + .02 * R(), w[1] + Math.sin(a) * r, R() * PI, .35 + .5 * R(), 1, k, k * .95, k * .8]); }
  inst(new THREE.BoxGeometry(1, .012, .02), col(std({ roughness: .8 }), '#d9bc62', '#a8935a', '#e9edf3'), straw);

  // ── grass tufts (crossed cards): tall on the north verge, hidden under the wheat in the field (autumn and frost reveal them), low on the south band and the road (up to 8 cm), stubble up to 25 cm ──
  const tN = [], tS = [], tC = [], tL = [], gcol = () => { const k = .8 + .42 * R(), t = R(); return [k * (1 - .12 * t), k, k * (1 - .25 * t)]; }, tuft = (L, x, y, z, h, w = 1) => L.push([x, y, z, (R() - .5) * .8, h * w * (.95 + .5 * R()), h, ...gcol()]);
  strat(NEAR[0], NEAR[1], -7.75, -3.75, .33, (x, z) => tuft(tN, x, vergeN(x, z) - .01, z, wreckD(x, z) < 4.2 ? .04 + .05 * R() : lerp(.1 + .1 * R(), .28 + .27 * R() + (R() < .08 ? .12 : 0), sst(3.8, 4.5, -z)), 1.5));          // north verge: dense tall tufts (trampled near the wrecks)
  strat(NEAR[0], NEAR[1], 3.72, 7.6, .33, (x, z) => tuft(tS, x, .012, z, Math.min(.25, (.09 + .16 * R()) * (.6 + .9 * fbm(x * .35 + 3, z * .5 + 9, 2))), 1.9));                                                    // south verge: uneven grass and weeds up to 25 cm
  strat(NEAR[0], NEAR[1], -46, -8.4, 1.05, (x, z) => { if (wreckD(x, z) > 4.4 && R() < .85) tuft(tC, x, .02, z, .22 + .28 * R(), 1.1); });                                                                            // tufts in the field (under the wheat in summer)
  strat(NEAR[0], NEAR[1], -.52, .52, .3, (x, z) => { if (dip(x) < .3) tuft(tL, x, .006, z + wob(x), .03 + .04 * R(), 1.3); });                                                                                        // grassy middle of the road (up to 7 cm)
  for (const s of [-1, 1]) strat(NEAR[0], NEAR[1], 2.35, 3.5, .7, (x, z) => tuft(tL, x, .008, s * z, .03 + .05 * R(), 1.3));
  strat(NEAR[0], NEAR[1], 7.7, 30, 1, (x, z) => tuft(tL, x, .015, z, .1 + .15 * R(), 1.15));
  const gTex = grassTex(), c3g = card(3), cross = card(2);
  inst(c3g, frost(col(cardMat(gTex, { amp: .09 }), '#74a63a', '#8f8244', '#ffffff'), .5), tN, true); inst(c3g, frost(col(cardMat(gTex, { amp: .07 }), '#7aa23e', '#8a7c42', '#ffffff'), .45), tS, true);
  inst(cross, frost(col(cardMat(gTex, { amp: .08 }), '#5f8a34', '#b8a65e', '#ffffff'), .5), tC, true); inst(cross, frost(col(cardMat(gTex, { amp: .05 }), '#7da041', '#a09550', '#f4f6fa'), .4), tL);
  // stubble south of the road: rows of short stalks
  const stub = []; for (let z = 7.9; z < 25; z += .5) for (let x = -150; x < 185; x += 1.25) { const k = .8 + .3 * R(); stub.push([x + R() * .4, .02, z + (R() - .5) * .1, (R() - .5) * .2, 1.25 + .2 * R(), .13 + .08 * R(), k, k, k * .95]); }
  inst(card(), frost(col(cardMat(stubTex()), '#d9bf68', '#a8965a', '#f4f6fa'), .3), stub);
  // field flowers on the north verge (poppy, cornflower, daisy): after summer they fade into the verge colour and disappear
  for (let kind = 0; kind < 3; kind++) { const fl = []; for (let i = 0; i < 2200 && fl.length < 700; i++) { const x = lerp(NEAR[0], NEAR[1], R()), z = -4.4 - 3.2 * R(), h = .36 + .26 * R(); if (fbm(x / 6 + kind * 7, z / 2 + kind, 2) > .5 && wreckD(x, z) > 4.3) fl.push([x, vergeN(x, z), z, (R() - .5) * .8, h * .34, h, 1, 1, 1]); }
    const fm = cardMat(flowerTex(kind), { amp: .09, test: .35 }), im = inst(card(), fm, fl), f = c3f('#ffffff', '#75703e', '#75703e'); SE.push(k => { im.visible = k < .5; fm.color.setRGB(...f(clamp(k * 2, 0, 1))); }); }

  // ── sunflowers: south behind the stubble (z > 34) and from z = 8 for x > 200. Near edges are plants (stem + head, heads turned to the camera), the field inside is a carpet ──
  const sfS = [], sfH = [], sun = (x, z, face) => { const h = 1.5 + .4 * R(), ry = face + (R() - .5) * 1.5, k = .85 + .25 * R(), hs = .3 + .08 * R(); sfS.push([x, .02, z, ry, .75 * (.9 + .3 * R()), h, k, k, k]); sfH.push([x + Math.sin(ry) * .06, .02 + h - hs * .55, z + Math.cos(ry) * .06, ry, hs, hs, k, k, k]); };
  strat(204, 520, 8.4, 30, .95, (x, z) => sun(x, z, -PI / 2)); strat(NEAR[0], 204, 34, 39, .95, (x, z) => sun(x, z, PI));
  scaleY(inst(card(), col(cardMat(stemTex(), { amp: .03 }), '#ffffff', '#8a7448', '#d9dee6'), sfS, true), 1, .5, .5); scaleY(inst(card(), col(cardMat(headTex(), { amp: .03, test: .4 }), '#ffffff', '#6a5234', '#dfe3ea'), sfH), 1, .5, .5);
  const SX = [...range(-900, 180, 60), ...range(190, 540, 5), ...range(560, 1700, 60)], Z_GRID_LOCAL = [6.5, 8.2, 9.5, 14, 22, 30, 33, 35, 37, 40, 46, 60, 90, 140, 215, 232];
  scaleY(add(field(SX, Z_GRID_LOCAL, (x, z) => { const f = Math.max(sst(198, 203, x) * sst(7.6, 9, z), sst(33, 36, z)) * (1 - sst(215, 232, z)) * sst(-900, -860, x) * (1 - sst(1660, 1700, x)), k = .8 + .35 * fbm(x / 9 + 2, z / 9 + 5, 3); return [.01 + 1.45 * f * (.92 + .16 * fbm(x / 4, z / 4, 2)), k, k, k]; }),
    col(std({ vertexColors: true, ...rp(gT, 1.4) }), '#ab9c26', '#5e4f2a', '#cfd5dc')), 1, .5, .5);

  // ── birches: 8 anchor trees + companions in groves + far groves. Trunk and branches (bark), dark crown core, leaf cards (green in summer, yellow in autumn), bare frosted twigs from 1.5; fallen leaves in autumn ──
  const BIRCH = [[-34, -16], [-30, -19], [52, -44], [57, -41], [140, -60], [-90, -30], [230, -35], [236, -39]], trees = BIRCH.map(q => [q[0], q[1]]), UP = new THREE.Vector3(0, 1, 0), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const [x, z] of BIRCH) for (let i = 0, n = 1 + Math.floor(R() * 2.5); i < n; i++) { const a = PI + (R() - .5) * 3.6, r = 3 + 4 * R(), tx = x + Math.cos(a) * r, tz = z - Math.abs(Math.sin(a)) * r - 1; if (wreckD(tx, tz) > 7) trees.push([tx, tz]); }
  for (const [gx, gz, n] of [[-22, -80, 7], [74, -97, 7], [186, -54, 6], [120, -120, 6], [-72, -108, 6], [-150, -52, 5], [330, -74, 6], [470, -150, 5], [640, -58, 6], [-300, -110, 6], [820, -190, 6], [90, -140, 5], [1000, -80, 5]]) for (let i = 0; i < n; i++) { const tx = gx + (R() - .5) * 14, tz = gz + (R() - .5) * 10; if (wreckD(tx, tz) > 7) trees.push([tx, tz]); }
  const mk = (p, q, s) => new THREE.Matrix4().compose(p, q, s), qy = a => new THREE.Quaternion().setFromAxisAngle(UP, a), Tm = [], Bm = [], Cm = [], Cc = [], Lm = [], Lc = [], Wm = [], Wc = [], GL = [], one = n => Array.from({ length: n }, () => [1, 1, 1]);
  for (const [x, z] of trees) { const h = 9.5 + 3.2 * R(), k = h / 10, cores = [];
    Tm.push(mk(v3(x, 0, z), qy(R() * TAU), v3(.17 * k, h, .17 * k)));
    for (const [f, rr] of [[.58, 1.5], [.76, 1.35], [.93, .95]]) { const c = v3(x + (R() - .5) * .9 * k, h * f, z + (R() - .5) * .9 * k), r = rr * k * (.9 + .25 * R()), s = .8 + .3 * R(); cores.push([c, r]); Cm.push(mk(c, qy(R() * TAU), v3(r, r * 1.15, r))); Cc.push([s, s, s]); }
    for (let i = 0; i < 7; i++) { const a = R() * TAU, f = .42 + .5 * i / 6, pitch = .55 + .45 * R(), len = (2.6 - 1.4 * i / 6) * k * (.8 + .4 * R()), d = v3(Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)); Bm.push(mk(v3(x, h * f, z), new THREE.Quaternion().setFromUnitVectors(UP, d), v3(.045 * k, len, .045 * k))); }
    for (let i = 0; i < 80; i++) { const [c, r] = cores[i % 3], th = R() * TAU, droop = i >= 60, ph = Math.acos(lerp(-.55, 1, R())), n = droop ? v3(Math.cos(th), 0, Math.sin(th)) : v3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      const p = c.clone().addScaledVector(n, r * (droop ? 1.05 : .95 + .35 * R())); if (droop) p.y -= r * (.5 + .5 * R());
      const rt = new THREE.Vector3().crossVectors(Math.abs(n.y) > .9 ? v3(1, 0, 0) : UP, n).normalize(), u2 = new THREE.Vector3().crossVectors(n, rt), s = (1.5 + 1.1 * R()) * k, sh = .75 + .4 * R(), ye = R();
      Lm.push(new THREE.Matrix4().makeBasis(rt, u2, n).scale(v3(s * (droop ? .7 : 1), s * (droop ? 1.5 : 1), 1)).setPosition(p)); Lc.push([sh * (1 + .15 * ye), sh, sh * (1 - .3 * ye)]); }
    for (let i = 0; i < 30; i++) { const f = .45 + .5 * R(), len = (3.2 - 1.6 * (f - .45) / .5) * k * (.8 + .4 * R()), s = .9 + .15 * R(); Wm.push(mk(v3(x, h * f, z), qy(R() * TAU), v3(len, len * (.8 + .4 * R()), 1))); Wc.push([s, s, s]); }
    for (let i = 0; i < 110; i++) { const a = R() * TAU, r = 5.5 * Math.sqrt(R()) * k, s = .85 + .25 * R(); GL.push([x + Math.cos(a) * r, .135 + .01 * R(), z + Math.sin(a) * r, R() * TAU, .1 + .06 * R(), 1, s, s, s * .9]); } }
  const trunkG = new THREE.CylinderGeometry(.32, 1, 1, 8, 6).translate(0, .5, 0), tp = trunkG.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + 1.6 * Math.sin(y * 3 + .6) * y * (1 - y)); } trunkG.computeVertexNormals();
  const bk = barkT(), bkm = t => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(2, 5); return c; }, barkM = col(std({ map: bkm(bk.map), normalMap: bkm(bk.normalMap), roughness: .7 }), '#ffffff', '#ffffff', '#f2f5ff');
  instM(trunkG, barkM, Tm, one(Tm.length), true); instM(new THREE.CylinderGeometry(.3, 1, 1, 5).translate(0, .5, 0), barkM, Bm, one(Bm.length), true);
  const coreI = instM(blobG(1), col(std({ vertexColors: true, roughness: 1, envMapIntensity: .35 }), '#3f7a26', '#b07c1a', '#b07c1a'), Cm, Cc, true), leafI = instM(new THREE.PlaneGeometry(1, 1), col(cardMat(leafTex(), { side: THREE.DoubleSide, test: .3 }), '#7cba44', '#e6ad24', '#e6ad24'), Lm, Lc, true);
  const twigI = instM(new THREE.PlaneGeometry(1, 1).translate(.5, .35, 0), std({ map: twigTex(), alphaTest: .3, side: THREE.DoubleSide, color: '#f2f5fc', roughness: .8, emissive: new THREE.Color(.24, .26, .32) }), Wm, Wc, true);
  const glM = std({ roughness: .85 }), glI = inst(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), glM, GL), glF = c3f('#d9a326', '#d9a326', '#e6dfcc'), glC = new THREE.Color();
  SE.push(k => { coreI.visible = leafI.visible = k < 1.5; twigI.visible = k >= 1.5; glI.visible = k > .5; glM.color.copy(carpetM.color).lerp(glC.setRGB(...glF(k)), sst(.5, .95, k)); });

  // ── telegraph poles (anchors poles: x = -400 … 1200 every 45 m, z = -6.5) with two arms, insulators and four sagging wires ──
  const poles = [], pg = [], ig = [], wr = [], zP = -SP.ROAD.w / 2 - 3; for (let x = -400; x <= 1200; x += 45) poles.push([x, zP]);
  poles.forEach(([x, z], i) => { pg.push(new THREE.CylinderGeometry(.09, .14, 7.7, 8).translate(x, 3.8, z), new THREE.BoxGeometry(.11, .11, 1.8).translate(x, 6.9, z), new THREE.BoxGeometry(.09, .09, 1.2).translate(x, 6.35, z), new THREE.BoxGeometry(.05, .95, .05).rotateX(.8).translate(x + .07, 6.55, z + .36), new THREE.BoxGeometry(.05, .95, .05).rotateX(-.8).translate(x + .07, 6.55, z - .36));
    for (const dz of [-.8, -.3, .3, .8]) { ig.push(new THREE.CylinderGeometry(.035, .05, .15, 6).translate(x, 7.03, z + dz)); if (i) wr.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(f => v3(lerp(poles[i - 1][0], x, f), 7.12 - 2.4 * f * (1 - f), z + dz))), 8, .014, 3)); } });
  add(G.merge(pg), col(std({ roughness: .85 }), '#5e4630', '#4c3c30', '#a9a4a8'), true); add(G.merge(ig), col(std({ roughness: .4 }), '#e9e6de', '#dcd9d2', '#f4f6fa')); add(G.merge(wr), col(std({ roughness: .6 }), '#2a2a2c', '#2a2a2c', '#e6eaf2'));

  // ── windmills: the far one at STEPPE.MILL and a nearer backdrop at M2 (anchor mill2) with haystacks. Octagonal wooden body on a stone base, gallery, cap, four lattice sails facing the stand; set({ t }) turns the sails slowly ──
  const mw = [], mr = [], ms = [], tower = new THREE.CylinderGeometry(2.7, 4.4, 12.8, 8).rotateY(PI / 8).translate(0, 7.6, 0), tu = tower.attributes.uv; for (let i = 0; i < tu.count; i++) tu.setXY(i, tu.getX(i) * 22, tu.getY(i) * 12.8);
  mw.push(tower, new THREE.CylinderGeometry(5.4, 5.4, .16, 8).rotateY(PI / 8).translate(0, 4.6, 0), new THREE.TorusGeometry(5.25, .05, 4, 8).rotateX(PI / 2).rotateY(PI / 8).translate(0, 5.6, 0), new THREE.CylinderGeometry(.28, .28, 2.2, 8).rotateX(PI / 2).translate(0, 13.1, 2.9), new THREE.BoxGeometry(.2, 10.5, .2).rotateX(.42).translate(0, 9.3, -4.9));
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; mw.push(new THREE.BoxGeometry(.1, 1, .1).translate(Math.sin(a) * 5.25, 5.1, Math.cos(a) * 5.25), new THREE.BoxGeometry(.14, 3.6, .14).rotateZ(.5).rotateY(a - PI / 2).translate(Math.sin(a) * 4.6, 2.9, Math.cos(a) * 4.6)); }
  mr.push(new THREE.CylinderGeometry(.5, 3.25, 2.7, 8).rotateY(PI / 8).translate(0, 15.35, 0), new THREE.CylinderGeometry(.08, .08, 1, 6).translate(0, 17.1, 0), new THREE.BoxGeometry(1.3, 2.4, .14).translate(0, 2.4, 3.92), new THREE.BoxGeometry(.7, .9, .12).translate(0, 8.2, 3.2), new THREE.BoxGeometry(.6, .8, .12).translate(0, 11.4, 2.85));
  ms.push(new THREE.CylinderGeometry(4.9, 5.1, 1.2, 8).rotateY(PI / 8).translate(0, .6, 0));
  const millW = col(M.wood({ col: '#8a6c4c', boards: 8, tile: 2.4, worn: .5, seed: 21, n: 512 }).clone(), '#ffffff', '#d2ccc6', '#e6ebf4'), millR = col(std({ roughness: .8 }), '#3e322b', '#352d2a', '#c9ced6'), millS = col(std({ roughness: .9, ...rp(gT, 2) }), '#a59d90', '#8f887e', '#d3d7de');
  const arm = G.merge([new THREE.BoxGeometry(.24, 10.6, .2).translate(0, 5.5, 0), new THREE.BoxGeometry(.08, 8.7, .08).translate(.75, 6.3, .05), new THREE.BoxGeometry(.08, 8.7, .08).translate(1.6, 6.3, .05), new THREE.BoxGeometry(.5, 8.7, .03).translate(-.32, 6.3, .05), ...Array.from({ length: 10 }, (_, j) => new THREE.BoxGeometry(1.75, .06, .06).translate(.82, 2.2 + j * .92, .05))]);
  const sailG = G.merge([0, 1, 2, 3].map(i => arm.clone().rotateZ(i * PI / 2))), mG = [[G.merge(mw), millW], [G.merge(mr), millR], [G.merge(ms), millS]], sailsAll = [];
  const mkMill = (x, z, ph) => { const m = new THREE.Group(); m.position.set(x, 0, z); m.rotation.y = Math.atan2(-x, -z); for (const [g, mat] of mG) { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; m.add(o); }
    const s = new THREE.Mesh(sailG, millW); s.position.set(0, 13.1, 3.85); s.castShadow = true; s.userData.ph = ph; s.rotation.z = ph; m.add(s); sailsAll.push(s); group.add(m); };
  mkMill(SP.MILL.x, SP.MILL.z, .4); mkMill(M2[0], M2[1], 1.1);
  // haystacks at the near mill (on the clearing without wheat)
  const hay = []; for (const [dx, dz, r] of [[-16, 9, 3], [-22, -4, 2.6], [13, 14, 3.2], [20, -7, 2.7], [-7, 19, 2.4]]) { const k = .9 + .2 * R(); hay.push([M2[0] + dx, r * .28, M2[1] + dz, R() * TAU, r, r * .82, k, k, k]); }
  inst(blobG(1, 5), col(std({ vertexColors: true, roughness: .95 }), '#d6b85c', '#a8904e', '#e3e6ec'), hay, true);

  // ── horizon: a north ridge with a mosaic of fields (0.45–1.3 km), two rings of far hills, tree rows and copses, a village with a church tower on the ridge and a hamlet at the mill ──
  const ridgeY = (x, z) => sst(-430, -700, z) * (1 - sst(-1000, -1320, z)) * (18 + 26 * fbm(x / 600 + 3, z / 500 + 1, 3));
  add(field(range(-3200, 3200, 100), range(-1320, -430, 55), (x, z) => { const hf = hash(Math.floor((x + z * .4) / 190), Math.floor((z - x * .2) / 120), 9), k = .8 + .3 * fbm(x / 240 + 5, z / 240, 3), c = hf > .62 ? [1.32, 1.14, .66] : hf < .22 ? [.72, .9, .72] : hf < .4 ? [1.02, .8, .58] : [1, 1, 1]; return [ridgeY(x, z) - .1, c[0] * k, c[1] * k, c[2] * k]; }),
    col(std({ vertexColors: true }), '#7f9a5c', '#8a8466', '#c3ccd9'));
  { const hp = [], hc = [], hi = [], SEG = 96; let base = 0;
    for (const [r0, r1, h0, h1, k0, k1, sd] of [[1900, 3000, 50, 120, .9, 1.05, 3], [3200, 5300, 150, 300, 1.15, 1.4, 8]]) { for (let i = 0; i <= SEG; i++) { const a = i / SEG * TAU, sn = Math.sin(a), cs = Math.cos(a), Hh = h0 + (h1 - h0) * fbm(cs * 2.2 + sd, sn * 2.2 + sd * 1.7, 4);
        for (let j = 0; j <= 6; j++) { const f = j / 6, r = r0 + (r1 - r0) * f, y = Hh * Math.sin(PI * Math.pow(f, .7)), k = lerp(k0, k1, y / h1); hp.push(sn * r, y - 1, -cs * r); hc.push(k, k, k * 1.08); if (i < SEG && j < 6) { const q = base + i * 7 + j; hi.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); } } }
      base = hp.length / 3; }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); hg.setIndex(hi); hg.computeVertexNormals();
    add(hg, col(std({ vertexColors: true, side: THREE.DoubleSide }), '#6f8a6c', '#84847a', '#bcc6d6')); }
  const blobs = [], bl = (x, z, H, y = 0) => { const k = .75 + .5 * R(), t = R(), w = H * (.24 + .1 * R()); blobs.push([x, y + H * .42, z, R() * TAU, w, H * .58, k * (1 + .2 * t), k, k * (1 - .2 * t)]); };
  for (let x = -900; x < 1700; x += 6 + 5 * R()) bl(x, -324 + (R() - .5) * 9, 9 + 6 * R());                                                   // tree row behind the wheat
  for (let c = 0; c < 30; c++) { const a = (R() - .5) * 3.6, r = 190 + 760 * R(), cx = Math.sin(a) * r, cz = -Math.cos(a) * r - 40, n = 4 + Math.floor(R() * 6); if (cz > -335) continue; for (let i = 0; i < n; i++) { const x = cx + (R() - .5) * 26, z = cz + (R() - .5) * 18; bl(x, z, 8 + 7 * R(), ridgeY(x, z)); } }
  // houses: white walls, dark and thatched roofs (colour in the vertices); a church with a tower
  const vg = [], tintG = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const roofG = (len, d, hr) => { const g = new THREE.CylinderGeometry(1, 1, 1, 3).rotateY(PI / 2).rotateZ(PI / 2).toNonIndexed(); g.scale(len, hr / 1.5, d / 1.732).translate(0, hr / 3, 0); g.computeVertexNormals(); return g; };
  const house = (x, z, ry, w, d, hh, wall, roof) => { const y = ridgeY(x, z); for (const g of [tintG(new THREE.BoxGeometry(w, hh, d).translate(0, hh / 2, 0), wall), tintG(roofG(w + .5, d + .7, d * .55).translate(0, hh, 0), roof)]) vg.push(g.rotateY(ry).translate(x, y - .2, z)); };
  const town = (cx, cz, n, rad) => { for (let i = 0; i < n; i++) { const a = R() * TAU, r = rad * Math.sqrt(R()), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * .6, wl = .82 + .16 * R(), th = R(); house(x, z, (R() - .5) * .9, 7 + 3 * R(), 5 + 1.5 * R(), 2.7 + .6 * R(), [wl, wl * .97, wl * .9], th < .5 ? [.42, .33, .2] : th < .8 ? [.2, .16, .14] : [.45, .2, .14]); if (R() < .7) bl(x + 5 + 4 * R(), z + (R() - .5) * 8, 6 + 5 * R(), ridgeY(x, z)); } };
  town(330, -660, 26, 95); town(SP.MILL.x + 170, SP.MILL.z - 60, 10, 60);
  { const x = 330, z = -655, y = ridgeY(x, z); for (const g of [tintG(new THREE.BoxGeometry(8, 7, 16).translate(0, 3.5, 0), [.9, .88, .82]), tintG(roofG(16.6, 8.6, 4).rotateY(PI / 2).translate(0, 7, 0), [.24, .2, .18]), tintG(new THREE.BoxGeometry(4.6, 16, 4.6).translate(0, 8, 9.5), [.92, .9, .84]), tintG(new THREE.ConeGeometry(3.6, 8, 4).rotateY(PI / 4).toNonIndexed().translate(0, 20, 9.5), [.22, .3, .26]), tintG(new THREE.SphereGeometry(1.5, 8, 6).translate(0, 17.2, 9.5), [.22, .3, .26])]) vg.push(g.translate(x, y - .2, z)); }
  add(G.merge(vg.map(g => { g.deleteAttribute('uv'); return g; })), col(std({ vertexColors: true, roughness: .85 }), '#ffffff', '#cfcac2', '#eef1f6'));
  inst(blobG(1, 7), col(std({ vertexColors: true, roughness: 1, envMapIntensity: .35 }), '#3f7226', '#a8842a', '#cfd6df'), blobs);

  // dusting of snow (only from season 1.5): flat irregular patches without thickness on the verges, road edges, stubble and in the field
  { const sp = [], si = []; for (let i = 0; i < 760; i++) { const x = lerp(NEAR[0], NEAR[1], R()), u = R(), z = u < .28 ? -3.9 - 4 * R() : u < .4 ? (R() < .5 ? -1 : 1) * (2.9 + .6 * R()) : u < .62 ? 3.8 + 3.6 * R() : u < .8 ? 7.8 + 20 * R() : -11 - 34 * R(), r = .18 + .75 * R() * R(), n = 14, a0 = R() * TAU, rad = Array.from({ length: n }, () => .68 + .34 * R());
      if (z < -9.5 && (wreckD(x, z) < 5.8 || fieldEdge(x) - z < 2.4)) continue;
      const y = z < -9.5 ? .148 : z < -3.6 ? vergeN(x, z) + .014 : Math.abs(z) < 3.6 ? .034 : .03, k0 = sp.length / 3; sp.push(x, y, z);
      for (let j = 0; j < n; j++) { const a = a0 + j / n * TAU; sp.push(x + Math.cos(a) * r * rad[j] * 1.3, y, z + Math.sin(a) * r * rad[j]); si.push(k0, k0 + 1 + (j + 1) % n, k0 + 1 + j); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals(); const snowI = add(sg, std({ color: '#f4f6fc', roughness: .75 })); SE.push(k => { snowI.visible = k >= 1.5; }); }

  // moon disc for the night (season 'night'): a big flat-lit sphere in the direction of the steppe_night light (the state's sky preset draws only a weak disc), no fog, no shadow
  const MOON = [759, 191.5, -434], moon = new THREE.Mesh(new THREE.SphereGeometry(24, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.45, 1.25), fog: false }));
  moon.position.set(...MOON); moon.visible = false; moon.name = 'moon'; group.add(moon);

  // ── set, anchors, statistics ──
  let cur = -1, curT = null, meshes = 0, tris = 0;
  const set = ({ season = 0, night, t } = {}) => { const nm = typeof season === 'string' ? season.replace('steppe_', '') : null, k = clamp(nm ? SEASONS[nm] ?? 0 : season, 0, 2);
    moon.visible = night ?? nm === 'night'; if (k !== cur) { cur = k; for (const f of SE) f(k); U.uAmp.value = k < 1 ? lerp(1, .7, k) : lerp(.7, .2, k - 1); }
    if (t != null && t !== curT) { curT = t; U.uT.value = t; for (const s of sailsAll) s.rotation.z = s.userData.ph + t * .22; } };
  set({ season: 0 });
  group.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  return { group, set, toW: c => toW(c, origin), P: (x, y, z) => P(x, y, z, origin), anchors: { mill: [SP.MILL.x, 16, SP.MILL.z], mill2: [M2[0], 16, M2[1]], moon: MOON, poles, birches: BIRCH }, stats: { meshes, tris: Math.round(tris), wheat: wheat.length, tufts: tN.length + tS.length + tC.length + tL.length, sunflowers: sfS.length, trees: trees.length } };
}

// ── demo ?m=sets/steppe: the sheet stage (world/showcase.js) with the steppe's own cameras (local frame = world, origin 0, 0); views listed in the header ──
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js'), w = await build(ctx), sh = (cx, cz, half = 46) => ({ cx, cz, half, dist: 110 });
  // the library Tiger at the stand for scale (as in the reference views); frosted in the frost views
  const tg = await (await import('../props/tiger.js')).build(ctx); if (!tg.group.parent) ctx.scene.add(tg.group); tg.group.rotation.y = SP.STAND.yaw;
  const box = new THREE.Box3(new THREE.Vector3(-3.5, 0, -1.7), new THREE.Vector3(3.5, 2.4, 1.7)), V = (pos, look, fov, state, shadow = sh(0, -6), o = {}) => ({ pos, look, fov, state, shadow, ...o });
  const SHEET = [V([-9, 2.2, 9], [10, 1.2, -6], 55, 'steppe_summer', sh(2, -4)), V([-14, 11, 14], [30, 0, -12], 58, 'steppe_summer', sh(10, -6)), V([22, 2.6, 8.5], [-1, 1.4, -2.5], 52, 'steppe_summer', sh(8, -2)),
    V([-24, 30, 36], [14, 0, -12], 50, 'steppe_summer', sh(6, -8, 50))];
  const A = [-7, 1.4, 6.5], B = [8, 1.6, -3], C = [8.6, 1.7, 7.6], D = [5.2, 1.6, -4];
  const views = [V(A, B, 58, 'steppe_summer'), V(A, B, 58, 'steppe_autumn'), V(A, B, 58, 'steppe_frost'), V([-14, 11, 14], [30, 0, -12], 58, 'steppe_summer'), V(C, D, 58, 'steppe_summer'), V(C, D, 58, 'steppe_autumn'),
    V([-2, 4.2, 13], [6, 1.2, -6], 50, 'steppe_frost'), V([40, 3.2, 22], [SP.MILL2.x, 9, SP.MILL2.z], 30, 'steppe_frost'),
    V([-6, 1.8, 8], [20, 4.5, -12], 58, 'steppe_night', sh(4, -4)), V([5.5, 1.1, 3.2], [11, 0, -.4], 48, 'steppe_frost', sh(10, 0, 20)), V([5.5, 1.1, 3.2], [11, 0, -.4], 48, 'steppe_autumn', sh(10, 0, 20)),
    V([372, 11, -14], [430, 8, -95], 40, 'steppe_summer', sh(430, -90, 40))];
  const sc = await showcase(ctx, w.group, { box, front: 'x', state: 'steppe_summer', ground: false, figure: false, strip: ['steppe_autumn', 'steppe_night', 'steppe_frost'], views,
    onView: (i, v) => { w.set({ season: v.state, t: 2.4 }); tg.set({ frost: v.state === 'steppe_frost' ? 1 : 0 }); } });
  for (let i = 0; i < 4; i++) Object.assign(sc.views[i], SHEET[i]);
  for (let i = 4; i < 7; i++) Object.assign(sc.views[i], { ...SHEET[0], state: sc.views[i].state });
  return sc;
}