// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/barn.js: COUNTRY BARN BY DAY (fort cluster): an old plank barn with a shingle roof (a few shingles missing, a hole above the chest), double doors open, a hay loft opening with a pulley,
// inside straw, hay bales and an old oak CHEST with iron bands and a padlock lit by a sun beam through the roof hole; outside a dirt yard with hens, a wheelbarrow, a pitchfork,
// a pole fence, a meadow with grass and flowers, far green hills and blue mountains. Units: metres, Y up; local origin = centre of the barn footprint on the ground.
// The barn is turned inside the group so the sun of its state shines PHI = 20 deg from the normal of the door gable (gable in sun, west wall in shade) and the beam through the hole
//   in the east roof lands on the front corner of the chest: the hole is computed from the sun direction, so it still fits if the state's sun changes. Barn axes: door gable in the plane z = -3.5
//   (faces -Z), ridge along Z, footprint 6 x 7 m, ridge 6.5 m. The inside is darker than the yard: inside materials have an aoMap (dims only the sky light), walls and roof have a dark inner shell.
// build(ctx, { origin = ORIGIN.barn ([0, 0, -600]), sky = null, skyPreset = 'cumulus_day', tune }) -> { group, origin, update(t), spots, cams, sky, groundY(x, z), hens, shadowAt() }.
//   The set adds itself to ctx.scene. sky = an existing sky api to share (else it loads world/skies.js, fallback world/sky_simple.js) and bakes ctx.envs.fort_barn once. No o.rot (it turns itself to the sun).
//   tune = { PHI, FILL, BEAM, BOUNCE, GRASS, AOIN } overrides the tuning constants K. spots (WORLD): yard (in front of the doors, facing the camera), chest (in front of the chest, facing it).
//   cams (WORLD [x, y, z, tx, ty, tz, fov]): main (barn and yard), chest (the chest in the beam), wide (barn in the landscape), side (three-quarter from the east). The hens peck (update(t)).
// Light state fort_barn (day, sun from the north-east, POST_DAY). Sky: world/skies.js 'cumulus_day'. The set re-centres the shadow map on itself when fort_barn is applied.
// Demo: ?m=sets/barn (4 views: main, chest, wide, side; &view=<name> pins one).
// Example: const b = await build(ctx); ctx.setState('fort_barn'); ctx.setCam(...); b.update(t);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import * as L from '../core/layout.js';
import { originOf } from './fort_layout.js';
import { additive } from '../props/lantern.js';

const V3 = THREE.Vector3, PI = Math.PI, { sst, lerp, clamp, fbm, hash2 } = util, C = h => new THREE.Color(h), v3 = (x, y, z) => new V3(x, y, z), UP = v3(0, 1, 0);
const K = { PHI: 20, FILL: .75, BEAM: .16, BOUNCE: 1.0, GRASS: 52000, AOIN: .32 };                    // sun angle from the normal of the gable (deg), fill light, beam strength, bounce from the straw, number of grass tufts, sky dimming inside
const BW = 3, BD = 3.5, EAVE = 3.3, RIDGE = 6.5, SLOPE = (RIDGE - EAVE) / BW, RA = Math.atan(SLOPE), OVH = .4, LS = (BW + OVH) / Math.cos(RA);   // half width, half depth, eaves, ridge, slope, overhang, length of a roof plane
const DOORW = 1.3, DOORH = 3.0, LOFT = { w: .65, y0: 3.72, y1: 5.18 }, CHEST = { x: 1.35, z: 1.42, yaw: .21, sink: .07, s: 1.15 }, YC = [0, -6];   // doors, hay loft opening, chest (local axes), yard centre
// colours (sRGB; post raises the saturation x 1.52 by day, so the base is muted)
const COL = {
  plank: ['#968a7e', '#8b7f73', '#a09487', '#81766b', '#a99d8f', '#928373'], beam: ['#8a7b6b', '#7d6f60', '#958779'], door: ['#8a7d70', '#7f7265', '#958a7c'],
  shingle: ['#7c7269', '#6f665d', '#877d72', '#655c54', '#90867a', '#74695c'], stone: ['#9b978f', '#8c8881', '#a9a49b', '#807c76', '#b2aca1'],
  straw: ['#d2b76e', '#c6a95f', '#dcc480', '#bb9d55'], hay: ['#c3ab66', '#b79d58', '#cdb674'], oak: ['#946d49', '#86603e', '#a07852'], oakDark: '#5c422d', rope: '#b59c6f',
  fence: ['#978b7d', '#8a7e70', '#a1968a', '#7f7467'], barrow: ['#8f7a62', '#80694f', '#9a866e'], flower: ['#f4f1e6', '#f0cf45', '#e58aa0', '#d9483f', '#f4f1e6', '#f0cf45', '#8f9be0'],
};

// ── helpers ──────────────────────────────────────────────────────────────
const M = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };
const pickc = (list, rnd, v = .08) => C(list[Math.floor(rnd() * list.length) % list.length]).multiplyScalar(1 - v + rnd() * 2 * v);
// vertex colour: f(x, y, z, normal.y) -> multiplier (painted variation)
const paint = (g, c, f) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), col = c.isColor ? c : C(c);
  for (let i = 0; i < p.count; i++) { const k = f ? f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)) : 1; a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const clean = g0 => { const g = g0.index ? g0.toNonIndexed() : g0; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  g.clearGroups(); return g; };
const merge = list => mergeGeometries(list.map(clean), false);
const uvm = (g, su, sv, ou = 0, ov = 0) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su + ou, a.getY(i) * sv + ov); return g; };
const box = (w, h, d, r = .015, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * .45, h * .45, d * .45));
// beam / board: long axis = Y (the texture grain runs along it), uv in metres (tile 0.6 x 2.4 m) with a random offset
const beam = (w, len, t, rnd, r = .014, seg = 1) => uvm(box(w, len, t, r, seg), w / .6, len / 2.4, rnd(), rnd());
const _m4 = new THREE.Matrix4();
const orient = (g, X, Y, p) => g.applyMatrix4(_m4.makeBasis(X, Y, new V3().crossVectors(X, Y)).setPosition(p));   // axes of the geometry -> X, Y, X x Y (orthonormal), centre to p
const span = (g, a, b, hint = UP) => { const Y = b.clone().sub(a).normalize(), X = hint.clone().addScaledVector(Y, -hint.dot(Y)).normalize(); return orient(g, X, Y, a.clone().add(b).multiplyScalar(.5)); };   // beam from a to b, width in the direction hint
const shp = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const hole = pts => new THREE.Path().setFromPoints(pts.map(p => new THREE.Vector2(p[0], p[1])));

// ── canvas textures (light: they multiply the vertex colour) ────────────────────────
function texes() {
  const rnd = util.rng(771), wrap = (w, h) => [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]];
  const blob = (g, x, y, r, rgb, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const grain = util.canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#efece6'; g.fillRect(0, 0, w, h);                                   // wood grain: long strokes and a few knots
    for (let i = 0; i < 150; i++) { const x = rnd() * w, a = .04 + rnd() * .13; g.strokeStyle = rnd() < .72 ? `rgba(58,46,36,${a})` : `rgba(255,250,240,${a * 1.6})`; g.lineWidth = .8 + rnd() * 3;
      g.beginPath(); g.moveTo(x, -4); g.bezierCurveTo(x + (rnd() - .5) * 12, h * .33, x + (rnd() - .5) * 12, h * .66, x + (rnd() - .5) * 6, h + 4); g.stroke(); }
    for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 6; g.fillStyle = 'rgba(52,40,30,.34)'; g.beginPath(); g.ellipse(x, y, r * .6, r, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(52,40,30,.2)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, r * 1.3, r * 2.1, 0, 0, 7); g.stroke(); } }, { repeat: true });
  const liner = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6a5c50'; g.fillRect(0, 0, w, h);                                    // inner shell: dark boards with joints
    for (let i = 0; i < 6; i++) { const x = i * w / 6; g.fillStyle = `rgba(${rnd() < .5 ? '255,240,215' : '30,20,12'},${.05 + rnd() * .12})`; g.fillRect(x, 0, w / 6, h); g.fillStyle = '#231c17'; g.fillRect(x - 2, 0, 4, h); }
    for (let i = 0; i < 70; i++) { const x = rnd() * w; g.strokeStyle = `rgba(30,22,16,${.05 + rnd() * .12})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - .5) * 8, h); g.stroke(); } }, { repeat: true });
  const strokes = (n, along) => util.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e6dfcc'; g.fillRect(0, 0, w, h);                    // straw: short stalks (along = laid one way as in a bale)
    for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, a = along ? (rnd() - .5) * .5 : rnd() * PI, l = 16 + rnd() * 46, k = rnd(), al = rnd();
      g.strokeStyle = k < .45 ? `rgba(96,70,26,${.14 + al * .2})` : k < .8 ? `rgba(255,251,228,${.3 + al * .4})` : `rgba(150,118,52,${.2 + al * .2})`; g.lineWidth = 1.2 + rnd() * 2.4;
      for (const [ox, oy] of wrap(w, h)) { g.beginPath(); g.moveTo(x + ox - Math.cos(a) * l / 2, y + oy - Math.sin(a) * l / 2); g.lineTo(x + ox + Math.cos(a) * l / 2, y + oy + Math.sin(a) * l / 2); g.stroke(); } } }, { repeat: true });
  const dirt = util.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, h);                                     // earth and stone: blotches and pebbles
    for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = 18 + rnd() * 60, rgb = rnd() < .55 ? '70,52,34' : '255,248,232', a = .06 + rnd() * .1; for (const [ox, oy] of wrap(w, h)) blob(g, x + ox, y + oy, r, rgb, a); }
    for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * h, r = 1 + rnd() * 3.2; g.fillStyle = rnd() < .5 ? `rgba(60,46,32,${.2 + rnd() * .25})` : `rgba(255,250,238,${.35 + rnd() * .3})`; g.beginPath(); g.ellipse(x, y, r, r * (.6 + rnd() * .4), rnd() * 3, 0, 7); g.fill(); } }, { repeat: true });
  const ray = util.canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h);                                         // beam: long streaks, strongest at the top (at the hole)
    for (let x = 0; x < w; x++) { const k = .45 + .55 * fbm(x * .09, 3.3, 3), c = a => `rgba(255,255,255,${(a * k).toFixed(3)})`, gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, c(0)); gr.addColorStop(.06, c(1)); gr.addColorStop(.55, c(.7)); gr.addColorStop(1, c(.38)); g.fillStyle = gr; g.fillRect(x, 0, 1, h); } });
  return { grain, liner, straw: strokes(1300, false), hay: strokes(1500, true), dirt, ray };
}
let _M = null;
function mats() {
  if (_M) return _M; const T = texes(), S = o => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o });
  const ao = k => { const v = Math.round(k * 255), t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; };   // 1 x 1 px: dims the diffuse light to k
  const inside = (m, k = K.AOIN) => { const c = m.clone(); c.aoMap = ao(k); return c; };
  const wood = S({ vertexColors: true, map: T.grain }), plain = S({ vertexColors: true, roughness: .85 }), iron = S({ color: '#282a32', roughness: .55, metalness: .45 });
  const straw = S({ vertexColors: true, map: T.straw, roughness: 1 }), hay = S({ vertexColors: true, map: T.hay, roughness: 1 }), stalk = S({ roughness: 1 });
  _M = { T, ao, inside, wood, plain, iron, straw, hay, stalk, woodIn: inside(wood, .55), ironIn: inside(iron, .55), plainIn: inside(plain, .6), hayIn: inside(hay, .45), stalkIn: inside(stalk, .45),
    liner: S({ map: T.liner, side: THREE.DoubleSide, aoMap: ao(K.AOIN) }), stone: S({ vertexColors: true, map: T.dirt, roughness: .96 }), ground: S({ vertexColors: true, map: T.dirt, roughness: 1 }) };
  return _M;
}

// ── LANDSCAPE: gently rolling meadow (flat around the yard), dirt yard and path, grass, flowers, hills in the haze ──────────────────────────
const H = (x, z) => { const r = Math.hypot(x - YC[0], z - YC[1]);
  return sst(13, 34, r) * ((fbm(x * .03 + 3.1, z * .03 + 7.7, 3) - .5) * 2.2 + (fbm(x * .09 + 11.3, z * .09 + 5.2, 3) - .5) * .7) + sst(45, 120, r) * (fbm(x * .011 + 1.7, z * .011 + 4.4, 3) - .42) * 10; };
const PATH = [[0, -3.7, 2.7], [-.7, -7.5, 3.1], [-1.6, -11, 2.4], [-1.9, -14.5, 1.2], [-1.2, -19, .85], [1, -27, .8], [6, -42, .75], [14, -70, .75]];   // axis of the yard and the path: x, z, half width
const pathD = (x, z) => { let b = 1e9; for (let i = 0; i < PATH.length - 1; i++) { const [ax, az, aw] = PATH[i], [bx, bz, bw] = PATH[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - lerp(aw, bw, t); if (d < b) b = d; } return b; };
const dirtAt = (x, z) => (Math.abs(x) < BW + .1 && Math.abs(z) < BD + .1 ? 1 : sst(.3, -.3, pathD(x, z) + (fbm(x * .45 + 3, z * .45 + 7, 3) - .5) * 1.4));   // 1 = earth, 0 = grass
function makeGround() {
  const N = 220, S = 104, n1 = N + 1, wp = u => S * (.25 * u + .75 * u * Math.pow(Math.abs(u), 1.6)), pos = new Float32Array(n1 * n1 * 3), col = new Float32Array(n1 * n1 * 3), uv = new Float32Array(n1 * n1 * 2), idx = [];   // mesh dense at the yard (0.24 m), sparse at the edge
  const g1 = C('#6a9648'), g2 = C('#86ab55'), g3 = C('#58833f'), d1 = C('#a8998a'), d2 = C('#928475'), d3 = C('#b9ad9f'), t = new THREE.Color(), td = new THREE.Color();
  for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) { const q = j * n1 + i, x = YC[0] + wp(i / N * 2 - 1), z = YC[1] + wp(j / N * 2 - 1), f = fbm(x * .07 + 2, z * .07 + 9, 3);
    pos[q * 3] = x; pos[q * 3 + 1] = H(x, z); pos[q * 3 + 2] = z; uv[q * 2] = x / 5; uv[q * 2 + 1] = z / 5;
    t.copy(g3).lerp(g1, sst(.3, .5, f)).lerp(g2, sst(.5, .72, f)); td.copy(d1).lerp(d2, sst(.35, .65, fbm(x * .3 + 1, z * .3 + 4, 2))).lerp(d3, sst(.55, .8, fbm(x * .8 + 7, z * .8 + 2, 2)) * .6); t.lerp(td, dirtAt(x, z));
    col[q * 3] = t.r; col[q * 3 + 1] = t.g; col[q * 3 + 2] = t.b; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const o = M(g, mats().ground, false, true); o.name = 'ground'; return o;
}
// distance: green hills and blue mountains (a ring from the edge of the meadow to the horizon; post adds the haze)
function makeFar() {
  const rings = 36, segs = 144, pos = [], col = [], idx = [], gA = C('#6f9a52'), gB = C('#5c8146'), gC = C('#4a6c47'), mA = C('#4a629a'), mB = C('#6379ae'), t = new THREE.Color();
  for (let k = 0; k <= rings; k++) { const r = 96 * Math.pow(1.1, k); for (let s = 0; s < segs; s++) { const a = s / segs * 2 * PI, x = YC[0] + r * Math.cos(a), z = YC[1] + r * Math.sin(a);
    const hills = sst(150, 520, r) * fbm(x * .0028 + 4, z * .0028 + 2, 4) * 95, rid = 1 - Math.abs(2 * fbm(x * .0009 + 7, z * .0009 + 3, 4) - 1), km = sst(1000, 2000, r), mt = km * (40 + 170 * Math.pow(rid, 1.6));
    pos.push(x, H(x, z) + hills + mt - .7 * sst(170, 148, r), z); t.copy(gB).lerp(gA, sst(.35, .6, fbm(x * .012 + 5, z * .012 + 1, 3))).lerp(gC, sst(250, 700, r) * .8).lerp(mA, sst(450, 1300, r) * .55).lerp(mB.clone().lerp(mA, sst(60, 190, mt)), sst(.2, .65, km)); col.push(t.r, t.g, t.b);
    if (k < rings) { const a0 = k * segs + s, a1 = k * segs + (s + 1) % segs, b0 = a0 + segs, b1 = a1 + segs; idx.push(a0, a1, b0, a1, b1, b0); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = M(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), false, true); o.name = 'far'; return o;
}
// grass: instanced tufts of blades as in sets/fort_fortress.js (dark foot, light tip, normals up, waving in the vertex shader from ctx.U.time); dense by the yard, sparser and bigger far away
function makeGrass(ctx, count) {
  const rnd = util.rng(5531), pos = [], nor = [], col = [], c0 = C('#3f622f'), c1 = C('#6a9e49'), c2 = C('#a3c96e'), cl = [c0, c1, c1.clone().lerp(c2, .6), c2], lv = [0, .4, .75, 1];
  for (let b = 0; b < 4; b++) { const a = b / 4 * 2 * PI + rnd() * .9, ox = Math.cos(a), oz = Math.sin(a), tw = rnd() * 1.4 - .7, wx = -oz * Math.cos(tw) + ox * Math.sin(tw), wz = ox * Math.cos(tw) + oz * Math.sin(tw), hh = .55 + rnd() * .35, lean = .16 + rnd() * .24;
    const P = (v, s) => [ox * (.05 + lean * v * v) + wx * .085 * (1 - v * .8) * s, hh * v, oz * (.05 + lean * v * v) + wz * .085 * (1 - v * .8) * s], nn = v3(ox * .4, 1, oz * .4).normalize();
    const put = (p, k) => { pos.push(...p); nor.push(nn.x, nn.y, nn.z); col.push(cl[k].r, cl[k].g, cl[k].b); };
    for (let k = 0; k < 3; k++) { const A = P(lv[k], -1), B = P(lv[k], 1), Cq = P(lv[k + 1], 1), D = P(lv[k + 1], -1);
      if (k < 2) { put(A, k); put(B, k); put(Cq, k + 1); put(A, k); put(Cq, k + 1); put(D, k + 1); } else { put(A, k); put(B, k); put(P(1, 0), 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = ctx.U.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float gk = position.y * position.y * 1.5; vec2 gp = instanceMatrix[3].xz;
        transformed.x += gk * .11 * sin(uTime * 1.7 + gp.x * .31 + gp.y * .23); transformed.z += gk * .07 * sin(uTime * 2.3 + gp.y * .37 - gp.x * .11);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };   // both sides of a blade are lit the same
  const im = new THREE.InstancedMesh(g, mat, count), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3(), k = new THREE.Color(); let n = 0;
  for (let i = 0; i < count * 40 && n < count; i++) { const a = rnd() * 2 * PI, r = 98 * Math.sqrt(rnd()), x = -2 + r * Math.cos(a), z = -10 + r * Math.sin(a), u = rnd();
    if (u > lerp(1, .05, sst(20, 60, r)) || (Math.abs(x) < BW + .28 && Math.abs(z) < BD + .28)) continue;
    const dd = dirtAt(x, z); if (dd > .12 + rnd() * .4) continue;
    const sc = (.45 + rnd() * .4) * (1 + 1.6 * sst(35, 90, r)) * lerp(1, .6, sst(0, .4, dd)); p.set(x, H(x, z) - .03, z); q.setFromAxisAngle(UP, rnd() * 2 * PI); s.set(sc, sc * (.8 + rnd() * .6), sc);
    im.setMatrixAt(n, M4.compose(p, q, s)); im.setColorAt(n, k.setRGB(.84 + rnd() * .32, .9 + rnd() * .2, .78 + rnd() * .3)); n++; }
  im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.receiveShadow = true; im.name = 'grass'; return im;
}
// meadow flowers: heads of five petals with a yellow centre, in nests (a few at the front fence and at the east fence)
function makeFlowers(extra) {
  const rnd = util.rng(5561), parts = [], list = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; parts.push(paint(new THREE.IcosahedronGeometry(.024, 0).scale(1.25, .4, .8).rotateY(-a).translate(Math.cos(a) * .032, 0, Math.sin(a) * .032), '#ffffff')); }
  parts.push(paint(new THREE.IcosahedronGeometry(.017, 0).translate(0, .008, 0), '#ffd23a'), paint(new THREE.CylinderGeometry(.004, .004, .3, 4).translate(0, -.15, 0), '#4f8a2e'));
  const g = merge(parts), centers = [...extra]; for (let i = 0; i < 400 && centers.length < extra.length + 26; i++) { const a = rnd() * 2 * PI, r = 5 + rnd() * 26, x = -2 + r * Math.cos(a), z = -9 + r * Math.sin(a); if (dirtAt(x, z) < .02 && !(Math.abs(x) < BW + 1 && Math.abs(z) < BD + 1)) centers.push([x, z]); }
  for (const [cx, cz] of centers) { const col = COL.flower[Math.floor(rnd() * COL.flower.length)], n = 5 + Math.floor(rnd() * 6);
    for (let i = 0; i < n; i++) { const a = rnd() * 2 * PI, r = rnd() * 1.0, x = cx + r * Math.cos(a), z = cz + r * Math.sin(a); if (dirtAt(x, z) > .05) continue; list.push({ p: v3(x, H(x, z) + .30 + rnd() * .16, z), c: C(rnd() < .8 ? col : COL.flower[Math.floor(rnd() * COL.flower.length)]), s: .7 + rnd() * .5, e: [(rnd() - .5) * .7, rnd() * 6, (rnd() - .5) * .7] }); } }
  const im = new THREE.InstancedMesh(g, mats().plain, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((o, i) => { im.setMatrixAt(i, M4.compose(o.p, q.setFromEuler(e.set(...o.e)), v3(o.s, o.s, o.s))); im.setColorAt(i, o.c); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.receiveShadow = true; im.name = 'flowers'; return im;
}

// ── BUILD ────────────────────────────────────────────────────────────────
// vertical wall boards in the plane (u, y): each one its own extruded piece with a bevel, its own width, colour and slight tilt; yb / yt = bottom and top as functions of u
function plankRun(out, rnd, u0, u1, yb, yt, { wmin = .24, wmax = .36, t = .04 } = {}) {
  let u = u0; while (u < u1 - 1e-4) { let w = wmin + rnd() * (wmax - wmin); if (u1 - (u + w) < wmin * .6) w = u1 - u; const a = u + .007 + rnd() * .012, b = u + w - .007 - rnd() * .012; u += w;
    const ya = yb(a) + rnd() * .05, yA = yt(a), yB = yt(b), dx = (rnd() - .5) * .014; if (Math.min(yA, yB) - ya < .06) continue;
    const bv = .008, g = new THREE.ExtrudeGeometry(shp([[a, ya], [b, ya], [b + dx, yB], [a + dx, yA]]), { depth: t - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -t / 2 + bv + (rnd() - .5) * .012); uvm(g, 1 / .6, 1 / 2.4, rnd(), rnd());
    const k0 = .80 + rnd() * .08; out.push(paint(g, pickc(COL.plank, rnd), (x, y) => lerp(k0, 1.04, sst(.45, 2.2, y)) * (.97 + .06 * hash2(Math.round(x * 40), Math.round(y * 3))))); }
}
// stone footing: two rows of rounded stones along a segment (a -> b)
function stoneRow(out, rnd, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, ang = Math.atan2(-uz, ux);
  for (const [y0, h] of [[-.03, .27], [.23, .23]]) { let s = -rnd() * .15; while (s < len - .1) { const l = Math.min(.28 + rnd() * .3, len - s + .04), d = .30 + rnd() * .06, hh = h + (rnd() - .5) * .04, c = s + l / 2; s += l + .012;
      out.push(paint(box(l, hh, d, .06, 2).rotateY(ang + (rnd() - .5) * .08).translate(ax + ux * c, y0 + hh / 2, az + uz * c), pickc(COL.stone, rnd, .1), (x, y, z, ny) => .9 + .12 * ny)); } }
}
// door leaf: 5 boards, rails toward Z on the inner side (+Z), wrought strap hinges outside (-Z); hinge axis = origin, the leaf runs along dir x X
function makeLeaf(rnd, dir) {
  const m = mats(), G = new THREE.Group(), W = 1.27, HH = 2.84, y0 = .09, w = [], ir = [], sh = (x, y, z, ny) => .92 + .1 * ny;
  for (let i = 0; i < 5; i++) { const pw = W / 5; w.push(paint(beam(pw - .012, HH - rnd() * .05, .042, rnd).translate(dir * (pw * (i + .5)), y0 + HH / 2, (rnd() - .5) * .006), pickc(COL.door, rnd), (x, y) => lerp(.84, 1.03, sst(.1, 1.6, y)))); }
  for (const y of [y0 + .34, y0 + HH - .34]) w.push(paint(beam(.15, W - .06, .036, rnd).rotateZ(PI / 2).translate(dir * W / 2, y, .038), pickc(COL.beam, rnd), sh));
  const ya = y0 + .43, yb = y0 + HH - .43, len = Math.hypot(W - .2, yb - ya), ang = Math.atan2(W - .2, yb - ya);                          // diagonal brace from the lower hinge to the upper free corner
  w.push(paint(beam(.14, len, .036, rnd).rotateZ(-dir * ang).translate(dir * W / 2, (ya + yb) / 2, .038), pickc(COL.beam, rnd), sh));
  for (const y of [y0 + .45, y0 + HH - .45]) { ir.push(box(.54, .07, .014, .005).translate(dir * .27, y, -.029), new THREE.CylinderGeometry(.052, .052, .014, 14).rotateX(PI / 2).translate(dir * .55, y, -.029), new THREE.CylinderGeometry(.024, .024, .16, 8).translate(-dir * .012, y, -.03));
    for (let k = 0; k < 3; k++) ir.push(new THREE.IcosahedronGeometry(.014, 1).translate(dir * (.09 + .17 * k), y, -.038)); }
  ir.push(box(.03, .26, .03, .01).translate(dir * (W - .15), y0 + 1.28, -.075), box(.03, .03, .05, .008).translate(dir * (W - .15), y0 + 1.39, -.05), box(.03, .03, .05, .008).translate(dir * (W - .15), y0 + 1.17, -.05));   // handle
  G.add(M(merge(w), m.wood), M(merge(ir), m.iron)); return G;
}
function makeBarn(sunL, T0) {
  const m = mats(), rnd = util.rng(5501), G = new THREE.Group(), cA = Math.cos(RA), sA = Math.sin(RA), ZE = BD + OVH, RP = v3(0, RIDGE, 0);
  const sl = s => ({ d: v3(s * cA, -sA, 0), n: v3(s * sA, cA, 0), zA: v3(0, 0, s) });                                                       // roof plane (s = +1 east): down direction, normal, axis along the ridge
  const onRoof = (s, sc, z, lift = 0) => { const f = sl(s); return RP.clone().addScaledVector(f.d, sc).addScaledVector(f.n, lift).add(v3(0, 0, z)); };
  // hole in the roof = intersection of the ray from the target T0 toward the sun with the east roof plane y = RIDGE - SLOPE x
  const kS = (RIDGE - T0.y - SLOPE * T0.x) / (sunL.y + SLOPE * sunL.x), HO = T0.clone().addScaledVector(sunL, kS), sh = clamp(HO.x / cA, .9, LS - .9), zh = clamp(HO.z, -BD + .75, BD - .75);
  const HP = [[-.55, -.66], [.03, -.76], [.56, -.60], [.52, .42], [-.06, .50], [-.56, .38]];                                                // outline of the hole around its centre: (along the ridge, down the slope)

  // walls: boards with joints; the door gable has the door opening and the hay loft opening
  const yr = x => RIDGE - SLOPE * Math.abs(x) - .03, base = () => .52, front = [], back = [], sides = [[], []], run = (out, a, b, yb, yt, o) => plankRun(out, rnd, a, b, yb, yt, o);
  run(front, -BW, -DOORW, base, yr); run(front, DOORW, BW, base, yr); run(front, -DOORW, -LOFT.w, () => DOORH + .15, yr); run(front, LOFT.w, DOORW, () => DOORH + .15, yr);
  run(front, -LOFT.w, 0, () => LOFT.y1, yr, { wmin: .2, wmax: .3 }); run(front, 0, LOFT.w, () => LOFT.y1, yr, { wmin: .2, wmax: .3 }); run(front, -LOFT.w, LOFT.w, () => DOORH + .15, () => LOFT.y0);
  run(back, -BW, 0, base, yr); run(back, 0, BW, base, yr); for (const k of [0, 1]) run(sides[k], -BD, BD, base, () => EAVE - .05);
  const walls = [...front.map(g => g.translate(0, 0, -BD)), ...back.map(g => g.translate(0, 0, BD)), ...sides[0].map(g => g.rotateY(PI / 2).translate(BW, 0, 0)), ...sides[1].map(g => g.rotateY(PI / 2).translate(-BW, 0, 0))];
  const pl = M(merge(walls), m.wood); pl.name = 'planks'; G.add(pl);

  // beams: corner posts, sill beams on the footing, door jambs, lintel, band under the gable, frame of the loft opening, gable boards, ridge beam with a pulley
  const F = [], IR = [], RO = [], fb = (g, c = pickc(COL.beam, rnd)) => F.push(paint(g, c, (x, y, z, ny) => .92 + .1 * ny));
  const hx = (len, h, t) => beam(h, len, t, rnd).rotateZ(PI / 2), hz = (len, h, t) => beam(h, len, t, rnd).rotateZ(PI / 2).rotateY(PI / 2);   // horizontal beam along X / Z (height h, thickness t)
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) fb(beam(.2, EAVE - .5, .2, rnd, .02, 2).translate(sx * (BW + .02), .46 + (EAVE - .5) / 2, zParam * (BD + .02)));
  for (const s of [-1, 1]) { fb(hx(BW - DOORW - .06, .13, .14).translate(s * (DOORW + .16 + (BW - DOORW - .06) / 2), .52, -BD - .05)); fb(hz(2 * BD + .1, .13, .14).translate(s * (BW + .05), .52, 0));
    fb(beam(.16, DOORH, .15, rnd, .02, 2).translate(s * (DOORW + .08), DOORH / 2, -BD - .06)); fb(beam(.1, LOFT.y1 - LOFT.y0, .1, rnd).translate(s * (LOFT.w + .03), (LOFT.y0 + LOFT.y1) / 2, -BD - .05)); }
  fb(hx(2 * BW + .1, .13, .14).translate(0, .52, BD + .05)); fb(hx(2 * DOORW + .68, .22, .16).translate(0, DOORH + .11, -BD - .07)); fb(hx(2 * BW + .2, .18, .13).translate(0, 3.51, -BD - .06));
  fb(hx(2 * LOFT.w + .28, .08, .13).translate(0, LOFT.y0 - .02, -BD - .06)); fb(hx(2 * LOFT.w + .32, .1, .12).translate(0, LOFT.y1 + .04, -BD - .055));
  for (const s of [-1, 1]) for (const z of [-ZE + .02, ZE - .02]) { const f = sl(s); fb(orient(beam(.17, LS + .1, .05, rnd), f.n, f.d, onRoof(s, LS / 2 - .02, z, -.035))); }
  const py = RIDGE - .98, pz = -BD - .95; fb(hz(1.55, .2, .17).translate(0, RIDGE - .42, -BD - .33));                                       // the ridge beam sticks out in front of the gable and carries the pulley (axis py, pz)
  fb(new THREE.CylinderGeometry(.15, .15, .06, 22).rotateZ(PI / 2).translate(0, py, pz), C('#7b6a58'));
  IR.push(box(.014, .5, .09, .005).translate(.042, py + .13, pz), box(.014, .5, .09, .005).translate(-.042, py + .13, pz), box(.035, .12, .035, .008).translate(0, py + .42, pz), new THREE.CylinderGeometry(.02, .02, .13, 8).rotateZ(PI / 2).translate(0, py, pz));
  const rope = (z, y1) => RO.push(paint(new THREE.CylinderGeometry(.017, .017, py - y1, 7).translate(0, (py + y1) / 2, z), COL.rope, (x, y) => .9 + .14 * hash2(Math.round(y * 30), 3)));
  rope(pz - .162, 2.3); rope(pz + .162, 3.25); RO.push(paint(new THREE.TorusGeometry(.162, .017, 6, 14, PI).rotateY(PI / 2).translate(0, py, pz), COL.rope), paint(new THREE.IcosahedronGeometry(.036, 1).translate(0, 3.25, pz + .162), COL.rope));
  IR.push(new THREE.TorusGeometry(.045, .011, 6, 12).rotateY(PI / 2).translate(0, 2.26, pz - .162));
  const fr = M(merge(F), m.wood); fr.name = 'frame'; G.add(fr, M(merge(IR), m.iron), M(merge(RO), m.plain));

  // footing
  const ST = []; stoneRow(ST, rnd, -BW - .14, -BD - .03, -DOORW - .14, -BD - .03); stoneRow(ST, rnd, DOORW + .14, -BD - .03, BW + .14, -BD - .03); stoneRow(ST, rnd, -BW - .14, BD + .03, BW + .14, BD + .03);
  for (const s of [-1, 1]) stoneRow(ST, rnd, s * (BW + .03), -BD, s * (BW + .03), BD);
  const st = M(merge(ST), m.stone); st.name = 'stones'; G.add(st);

  // dark inner shell (walls, roof underside with the hole, loft floor with hay above the doors): shades the inside; it is dark in the board joints and under missing shingles
  const LN = [], xi = BW - .035, yl = x => RIDGE - SLOPE * Math.abs(x) + .01, fs = shp([[-xi, 0], [-DOORW, 0], [-DOORW, DOORH], [DOORW, DOORH], [DOORW, 0], [xi, 0], [xi, yl(xi)], [0, yl(0)], [-xi, yl(xi)]]);
  fs.holes.push(hole([[-LOFT.w, LOFT.y0], [LOFT.w, LOFT.y0], [LOFT.w, LOFT.y1], [-LOFT.w, LOFT.y1]]));
  LN.push(uvm(new THREE.ShapeGeometry(fs), 1 / 1.5, 1 / 1.5).translate(0, 0, -BD + .035), uvm(new THREE.ShapeGeometry(shp([[-xi, 0], [xi, 0], [xi, yl(xi)], [0, yl(0)], [-xi, yl(xi)]])), 1 / 1.5, 1 / 1.5).translate(0, 0, BD - .035));
  for (const s of [-1, 1]) LN.push(uvm(new THREE.PlaneGeometry(2 * BD - .06, EAVE + .045), 2 * BD / 1.5, EAVE / 1.5).rotateY(PI / 2).translate(s * xi, (EAVE + .045) / 2, 0));
  for (const s of [1, -1]) { const f = sl(s), ds = shp([[-ZE, 0], [ZE, 0], [ZE, LS], [-ZE, LS]]); if (s > 0) ds.holes.push(hole(HP.map(([dz, dv]) => [zh + dz, sh + dv])));
    LN.push(orient(uvm(new THREE.ShapeGeometry(ds), 1 / 1.5, 1 / 1.5), f.zA, f.d, RP)); }
  LN.push(box(4.15, .07, 2.1, .01).translate(-.875, 3.3, -BD + 1.13));
  const ln = M(merge(LN), m.liner); ln.name = 'liner'; G.add(ln);

  // shingles: rows of real shingles (instances), each with its own width, length and colour; a few are missing, there is a hole above the chest; boards cover the ridge
  const SHG = paint(uvm(new RoundedBoxGeometry(.4, .04, .62, 1, .012), .7, .3), '#ffffff', (x, y, z) => .86 + .18 * sst(-.31, .2, z)), tau = .08, e = .40, inst = [];
  const hit = (zc, w, lo, len) => Math.min(zc + w / 2, zh + .52) - Math.max(zc - w / 2, zh - .52) > .04 && Math.min(lo, sh + .46) - Math.max(lo - len, sh - .70) > .04;
  const GAPS = { 1: [[1.6, 1.4, .3, .3]], [-1]: [[-1.9, 2.25, .42, .38], [.75, 3.6, .36, .34], [-3.0, 4.2, .3, .3]] }, gap = (s, zc, sc) => GAPS[s].some(([gz, gs, hz, hs]) => Math.abs(zc - gz) < hz && Math.abs(sc - gs) < hs);   // nests of missing shingles (z, down the slope, half sizes)
  for (const s of [1, -1]) { const f = sl(s), nT = f.n.clone().multiplyScalar(Math.cos(tau)).addScaledVector(f.d, -Math.sin(tau));
    for (let j = 0; LS + .07 - j * e > .3; j++) { const low = LS + .07 - j * e; let z = -ZE - .05 - rnd() * .3;
      while (z < ZE + .05) { const w0 = .30 + rnd() * .22, z0 = Math.max(z, -ZE - .05), z1 = Math.min(z + w0, ZE + .05), w = z1 - z0 - .012, zc = (z0 + z1) / 2, len = .62 + (rnd() - .5) * .07, lo = low + (rnd() - .5) * .045; z += w0;
        if (w < .1 || (s > 0 && hit(zc, w, lo, len)) || gap(s, zc, lo - len / 2) || rnd() < .02) continue;
        const slip = rnd() < .03 ? .06 + rnd() * .1 : 0, c = pickc(COL.shingle, rnd, .1); if (rnd() < .07) c.lerp(C('#6f7a55'), .35);          // sometimes slipped or mossy green
        inst.push({ p: onRoof(s, lo + slip - len / 2, zc, .024 + len / 2 * Math.sin(tau)), X: f.zA, Y: nT, sx: w / .4, zParam: len / .62, c }); } }
    for (let k = 0; k < 6; k++) { const w = 2 * (ZE + .04) / 6; inst.push({ p: onRoof(s, .16, -ZE - .04 + w * (k + .5), .085 + (rnd() - .5) * .012), X: f.zA, Y: f.n, sx: (w - .015) / .4, zParam: .36 / .62, c: pickc(COL.shingle, rnd, .06) }); } }
  const shin = new THREE.InstancedMesh(SHG, m.wood, inst.length), mt = new THREE.Matrix4();
  inst.forEach((o, i) => { shin.setMatrixAt(i, mt.makeBasis(o.X.clone().multiplyScalar(o.sx), o.Y, new V3().crossVectors(o.X, o.Y).multiplyScalar(o.zParam)).setPosition(o.p)); shin.setColorAt(i, o.c); });
  shin.instanceMatrix.needsUpdate = true; shin.instanceColor.needsUpdate = true; shin.castShadow = shin.receiveShadow = true; shin.frustumCulled = false; shin.name = 'shingles'; G.add(shin);

  // doors: west leaf wide open (the rails show), east leaf ajar
  const lw = makeLeaf(rnd, 1), le = makeLeaf(rnd, -1); lw.position.set(-DOORW, 0, -BD - .16); lw.rotation.y = 150 * PI / 180; le.position.set(DOORW, 0, -BD - .16); le.rotation.y = -35 * PI / 180; G.add(lw, le);

  // sun beam from the hole: an additive prism from the outline of the hole to the ground (slightly widening); the real sun through the hole draws the light patch on the chest
  const hp = HP.map(([dz, dv]) => onRoof(1, sh + dv, zh + dz)), ctr = hp.reduce((a, p) => a.add(p), v3(0, 0, 0)).multiplyScalar(1 / hp.length), drop = p => p.clone().addScaledVector(sunL, -(p.y - .03) / sunL.y), cb = drop(ctr);
  const bot = hp.map(p => drop(p).sub(cb).multiplyScalar(1.1).add(cb)), bp = [], bu = [], bi = [];
  hp.forEach((p, i) => { const j = (i + 1) % hp.length, o = bp.length / 3; bp.push(...p.toArray(), ...hp[j].toArray(), ...bot[j].toArray(), ...bot[i].toArray()); bu.push(i / 6, 1, (i + 1) / 6, 1, (i + 1) / 6, 0, i / 6, 0); bi.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setIndex(bi);
  const ray = new THREE.Mesh(bg, additive(new THREE.MeshBasicMaterial({ map: m.T.ray, color: new THREE.Color(1, .9, .7), opacity: K.BEAM, side: THREE.DoubleSide, fog: false }))); ray.name = 'sunbeam'; ray.renderOrder = 5; G.add(ray);
  return { group: G, hole: ctr, spot: cb };
}

// ── CHEST: oak, arched lid of staves, black iron bands with rivets, iron corners, a big padlock. Front (lock) toward -Z, stands on y = 0, 1.1 x 0.62 x 0.70 m (the set scales it up)
function makeChest() {
  const m = mats(), rnd = util.rng(5521), G = new THREE.Group(), w = [], ir = [], lk = [], W = 1.1, D = .62, HB = .46, R = .32, yc = HB + .24 - R, A = Math.asin(D / 2 / R);
  const P = (g, c = pickc(COL.oak, rnd, .07)) => w.push(paint(g, c, (x, y, z, ny) => .93 + .1 * ny));
  P(box(W - .05, HB - .03, D - .05, .01).translate(0, HB / 2, 0), C(COL.oakDark));                                                           // inner box (dark, it shows in the joints)
  for (let i = 0; i < 3; i++) { const bh = HB / 3, y = bh * (i + .5);
    for (const s of [-1, 1]) { P(beam(bh - .008, W, .034, rnd, .012).rotateZ(PI / 2).translate(0, y, s * (D / 2 - .017))); P(beam(bh - .008, D - .07, .034, rnd, .012).rotateZ(PI / 2).rotateY(PI / 2).translate(s * (W / 2 - .017), y, 0)); } }
  for (let k = 0; k < 7; k++) { const th = -A + (k + .5) * 2 * A / 7; P(beam(.125, W, .032, rnd, .012).rotateZ(PI / 2).rotateX(th - PI / 2).translate(0, yc + R * Math.cos(th), R * Math.sin(th))); }   // lid staves
  const cap = new THREE.Shape(); cap.absarc(0, yc, R - .016, PI / 2 - A, PI / 2 + A, false); cap.closePath();
  for (const s of [-1, 1]) P(uvm(new THREE.ExtrudeGeometry(cap, { depth: .03, bevelEnabled: false, curveSegments: 14 }), 1 / .6, 1 / 2.4).rotateY(-PI / 2).translate(s > 0 ? W / 2 - .002 : -W / 2 + .032, 0, 0));   // lid ends
  // iron: bands over the front, the lid and the back, lid rims, foot, corners, rivets
  const band = (x, wd) => { const s = new THREE.Shape(); s.absarc(0, 0, R + .034, PI / 2 - A - .02, PI / 2 + A + .02, false); s.absarc(0, 0, R + .018, PI / 2 + A + .02, PI / 2 - A - .02, true); s.closePath();
    ir.push(new THREE.ExtrudeGeometry(s, { depth: wd, bevelEnabled: false, curveSegments: 14 }).rotateY(-PI / 2).translate(x + wd / 2, yc, 0)); };
  for (const x of [-.3, .3]) { band(x, .075); for (const s of [-1, 1]) { ir.push(box(.075, HB + .01, .012, .004).translate(x, HB / 2, s * (D / 2 + .004))); for (const y of [.07, .21, .35]) ir.push(new THREE.IcosahedronGeometry(.013, 1).translate(x, y, s * (D / 2 + .012))); }
    for (const a of [-.8, -.4, 0, .4, .8]) ir.push(new THREE.IcosahedronGeometry(.013, 1).translate(x, yc + (R + .036) * Math.cos(a * A), (R + .036) * Math.sin(a * A))); }
  for (const x of [-W / 2 + .03, W / 2 - .03]) band(x, .045);
  for (const s of [-1, 1]) { ir.push(box(W + .014, .045, .012, .004).translate(0, .032, s * (D / 2 + .004)), box(.012, .045, D + .014, .004).translate(s * (W / 2 + .004), .032, 0));
    for (const t of [-1, 1]) ir.push(box(.058, HB, .011, .004).translate(s * (W / 2 - .029), HB / 2, t * (D / 2 + .005)), box(.011, HB, .058, .004).translate(s * (W / 2 + .005), HB / 2, t * (D / 2 - .029)));
    ir.push(new THREE.TorusGeometry(.055, .012, 6, 12, PI).rotateZ(PI).rotateY(PI / 2).translate(s * (W / 2 + .02), .31, 0)); }                // side handles
  // lock: plate, hasp from the lid, big padlock with a brass keyhole
  const zf = -(D / 2 + .006); ir.push(box(.16, .15, .012, .005).translate(0, HB - .1, zf), box(.07, .19, .012, .005).rotateX(.1).translate(0, HB + .035, zf - .012), new THREE.TorusGeometry(.03, .009, 6, 10).rotateY(PI / 2).translate(0, HB - .1, zf - .02));
  lk.push(paint(box(.17, .15, .06, .024, 2).translate(0, HB - .235, zf - .046), '#474b56', (x, y, z, ny) => .9 + .14 * ny), paint(new THREE.TorusGeometry(.052, .016, 8, 16, PI).translate(0, HB - .162, zf - .046), '#3a3d47'),
    paint(new THREE.CylinderGeometry(.024, .024, .008, 12).rotateX(PI / 2).translate(0, HB - .24, zf - .078), '#b79a5e'), paint(box(.009, .032, .006, .002).translate(0, HB - .245, zf - .083), '#1c1c20'));
  G.add(M(merge(w), m.woodIn), M(merge(ir), m.ironIn), M(merge(lk), m.plainIn)); G.children[0].name = 'chest';
  return { group: G, lidY: HB + .24, lid: z => yc + Math.sqrt(Math.max(0, (R + .016) ** 2 - z * z)) };
}

// ── HEN: round and funny; looks toward +Z. tilt = body with head (axis at the hips), head = head (axis at the neck), legs = legs ─────────────────────
function makeHen(kind, mat) {
  const G = new THREE.Group(), tilt = new THREE.Group(), head = new THREE.Group(), b = [], h = [], l = [], cB = kind ? '#a56d47' : '#efe9dc', cW = kind ? '#8b5837' : '#ddd5c4', cT = kind ? '#7a4a2e' : '#e2d9c6';
  const sph = (r, sx, sy, zParam, x, y, z, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs).scale(sx, sy, zParam).translate(x, y, z), shd = (x, y, z, ny) => lerp(.84, 1.05, sst(-.8, .9, ny));
  b.push(paint(sph(.16, 1, .95, 1.16, 0, .12, 0, 22, 16), cB, shd), paint(sph(.07, .8, 1.25, .75, 0, .235, -.165), cT, shd));                // body, tail
  for (const s of [-1, 1]) b.push(paint(sph(.1, .34, .72, 1.08, s * .142, .13, -.02), cW, shd));                                             // wings
  if (kind) b.push(paint(sph(.105, 1, 1, .8, 0, .075, .1), '#ecdcc0', shd));                                                                 // light breast of the brown hen
  h.push(paint(sph(.085, 1, 1, 1, 0, .07, .06, 18, 14), cB, shd), paint(sph(.024, .55, 1, 1, 0, .158, .03, 8, 6), '#c8362e'), paint(sph(.03, .55, 1, 1, 0, .168, .065, 8, 6), '#c8362e'), paint(sph(.024, .55, 1, 1, 0, .152, .098, 8, 6), '#c8362e'),
    paint(new THREE.ConeGeometry(.028, .07, 10).rotateX(PI / 2).translate(0, .062, .158), '#e89a2a'), paint(sph(.02, .8, 1.5, .8, 0, .022, .128, 8, 6), '#c8362e'));
  for (const s of [-1, 1]) { h.push(paint(sph(.013, 1, 1, 1, s * .058, .092, .118, 8, 6), '#141416')); l.push(paint(new THREE.CylinderGeometry(.01, .01, .14, 6).translate(s * .055, .07, 0), '#dfa038'));
    for (const a of [-.55, 0, .55]) l.push(paint(new THREE.BoxGeometry(.014, .012, .065).translate(0, .006, .03).rotateY(a).translate(s * .055, 0, 0), '#dfa038')); }
  const legs = M(merge(l), mat); head.add(M(merge(h), mat)); head.position.set(0, .20, .07); tilt.add(M(merge(b), mat), head); tilt.position.set(0, .13, 0); G.add(tilt, legs);
  return { group: G, tilt, head, legs };
}

// ── YARD: wheelbarrow, pitchfork, pole fence ─────────────────────────────────────────
function makeBarrow() {
  const m = mats(), rnd = util.rng(5541), G = new THREE.Group(), w = [], ir = [], P = (g, c = pickc(COL.barrow, rnd)) => w.push(paint(g, c, (x, y, z, ny) => .9 + .12 * ny));
  P(beam(.56, .92, .035, rnd).rotateX(PI / 2).translate(0, .44, -.05));                                                                      // bottom of the tray
  for (const s of [-1, 1]) { P(orient(beam(.30, .95, .03, rnd), v3(s * Math.sin(.22), Math.cos(.22), 0), v3(0, 0, 1), v3(s * .315, .59, -.05)));   // sides flaring upward
    const a = v3(s * .14, .27, .78), b = v3(s * .33, .62, -1.15), top = a.clone().lerp(b, .62); P(span(beam(.055, a.distanceTo(b), .05, rnd, .02, 2), a, b));   // handles from the wheel to the grips
    P(span(beam(.05, .56, .045, rnd), top, v3(s * .30, -.03, top.z - .08), v3(1, 0, 0))); }                                                    // legs
  P(orient(beam(.30, .62, .03, rnd), v3(0, Math.cos(.3), Math.sin(.3)), v3(1, 0, 0), v3(0, .59, .43))); P(orient(beam(.22, .62, .03, rnd), v3(0, Math.cos(.25), -Math.sin(.25)), v3(1, 0, 0), v3(0, .55, -.53)));
  P(new THREE.CylinderGeometry(.26, .26, .055, 22).rotateZ(PI / 2).translate(0, .26, .78), C('#7a654e'));                                    // wooden wheel with an iron tyre
  ir.push(new THREE.TorusGeometry(.26, .017, 6, 24).rotateY(PI / 2).translate(0, .26, .78), new THREE.CylinderGeometry(.05, .05, .13, 10).rotateZ(PI / 2).translate(0, .26, .78), new THREE.CylinderGeometry(.016, .016, .34, 6).rotateZ(PI / 2).translate(0, .26, .78));
  G.add(M(merge(w), m.wood), M(merge(ir), m.iron)); return G;
}
function makeFork() {
  const m = mats(), G = new THREE.Group(), ir = [box(.26, .026, .026, .008).translate(0, .33, 0), new THREE.CylinderGeometry(.021, .024, .12, 8).translate(0, .39, 0)];
  for (const x of [-.11, -.037, .037, .11]) ir.push(new THREE.CylinderGeometry(.011, .006, .33, 6).translate(0, -.165, 0).rotateX(-.1).translate(x, .33, 0));
  G.add(M(paint(new THREE.CylinderGeometry(.017, .02, 1.5, 8).translate(0, 1.14, 0), '#9a8062', (x, y) => .9 + .12 * hash2(Math.round(y * 14), 7)), m.plain), M(merge(ir), m.iron)); return G;
}
function fence(out, rnd, pts) {
  const P = pts.map(([x, z]) => v3(x, H(x, z), z));
  for (const p of P) { const h = 1.06 + rnd() * .14; out.push(paint(beam(.13 + rnd() * .03, h + .25, .12 + rnd() * .03, rnd, .028, 2).rotateZ((rnd() - .5) * .09).rotateX((rnd() - .5) * .09).rotateY(rnd() * PI).translate(p.x, p.y + h / 2 - .125, p.z), pickc(COL.fence, rnd), (x, y) => lerp(.8, 1.05, sst(p.y, p.y + .7, y)))); }
  for (let i = 0; i < P.length - 1; i++) for (const y of [.40, .82]) { const a = P[i].clone(), b = P[i + 1].clone(), dir = b.clone().sub(a).setY(0).normalize(), side = v3(-dir.z, 0, dir.x).multiplyScalar(.085); a.addScaledVector(dir, -.16); b.addScaledVector(dir, .16);
      a.y += y + (rnd() - .5) * .09; b.y += y + (rnd() - .5) * .09; out.push(paint(span(beam(.085 + rnd() * .025, a.distanceTo(b), .06, rnd, .026, 2), a.add(side), b.add(side)), pickc(COL.fence, rnd), (x, y2, z, ny) => .92 + .1 * ny)); }
}

// ── INSIDE: straw on the floor (spilling out of the doors into the yard), heaps around the chest, hay bales, hay in the loft ─────────────────────────────
const strawM = (x, z) => { if (Math.abs(x) > 2.93 || z > 3.43) return 0; if (z >= -3.45) return 1; const t = (-3.45 - z) / 1.9, w = lerp(1.3, .5, t), cx = lerp(-.3, -.85, t);
  return sst(w, w - .5, Math.abs(x - cx) + (fbm(x * 2.1 + 4, z * 2.1 + 1, 2) - .5) * .6) * sst(1, .7, t); };
const strawH = (x, z) => { const mk = strawM(x, z); if (mk < .02) return -.03; const g = (cx, cz, a, r2) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / r2), ins = sst(-3.5, -3.0, z);
  return mk * (.045 + .09 * fbm(x * 1.3 + 5, z * 1.3 + 9, 3)) + ins * (g(2.12, 1.4, .46, .3) + g(1.5, 2.0, .40, .35) + g(1.98, .9, .22, .1) + g(.75, .9, .07, .4) + g(-2.4, 2.4, .25, .8) + g(2.5, -2.6, .3, .5)); };
function stalks(list, mat) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.016, .012, 1), mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3();
  list.forEach((o, i) => { im.setMatrixAt(i, M4.compose(o.p, q.setFromEuler(e.set(o.pitch, o.yaw, 0, 'YXZ')), s.set(1, 1, o.len))); im.setColorAt(i, o.c); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.receiveShadow = true; im.frustumCulled = false; return im;
}
function makeInside(chest) {
  const m = mats(), rnd = util.rng(5511), G = new THREE.Group(), X0 = -2.92, X1 = 2.92, Z0 = -5.6, Z1 = 3.42, nx = 50, nz = 76, n1 = nx + 1, pos = [], col = [], uv = [], uv1 = [], mk = [], idx = [], t = new THREE.Color(), cs = COL.straw.map(C);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(X0, X1, i / nx), z = lerp(Z0, Z1, j / nz), f = fbm(x * 1.7 + 2, z * 1.7 + 6, 3); mk.push(strawM(x, z)); pos.push(x, strawH(x, z), z); uv.push(x / 1.6, z / 1.6); uv1.push(i / nx, j / nz);
    t.copy(cs[3]).lerp(cs[0], sst(.3, .5, f)).lerp(cs[2], sst(.5, .75, f)); col.push(t.r, t.g, t.b); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; if (Math.max(mk[a], mk[b], mk[c], mk[d]) < .02) continue; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2)); g.setIndex(idx); g.computeVertexNormals();
  const aoT = util.canvasTex(16, 128, (c, w, h) => { for (let y = 0; y < h; y++) { const z = lerp(Z0, Z1, 1 - (y + .5) / h), v = Math.round(255 * lerp(1, .45, sst(-3.75, -3.05, z))); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, w, 1); } });   // the straw inside is in shade, in front of the doors in the sun
  aoT.colorSpace = THREE.NoColorSpace; aoT.channel = 1; const sm = m.straw.clone(); sm.aoMap = aoT; const floor = M(g, sm, false, true); floor.name = 'straw'; G.add(floor);

  // scattered stalks: inside, on the tongue of straw in front of the doors, loose in the yard, on the chest lid and over the sill of the loft opening
  const inL = [], outL = [], sc = () => C(COL.straw[Math.floor(rnd() * 4)]).multiplyScalar(1.02 + rnd() * .3);
  for (let i = 0; i < 4200; i++) { const x = lerp(X0, X1, rnd()), z = lerp(Z0, Z1, rnd()), k = strawM(x, z); if (k < .15 || rnd() > k) continue; (z > -3.45 ? inL : outL).push({ p: v3(x, strawH(x, z) + .012 + rnd() * .02, z), yaw: rnd() * PI, pitch: (rnd() - .5) * .4, len: .22 + rnd() * .32, c: sc() }); }
  for (let i = 0; i < 520; i++) { const x = lerp(-3.2, 2.2, rnd()), z = lerp(-8.2, -3.7, rnd()); if (rnd() > sst(-8.2, -4.4, z) * .75 || strawM(x, z) > .3) continue; outL.push({ p: v3(x, .009, z), yaw: rnd() * PI, pitch: (rnd() - .5) * .08, len: .18 + rnd() * .26, c: sc() }); }
  for (let i = 0; i < 26; i++) { const lx = lerp(.02, .5, rnd()), lz = lerp(-.24, .26, rnd()), p = v3(lx, chest.lid(lz) + .012, lz).multiplyScalar(CHEST.s).applyAxisAngle(UP, CHEST.yaw).add(v3(CHEST.x, -CHEST.sink, CHEST.z)); inL.push({ p, yaw: rnd() * PI, pitch: (rnd() - .5) * .5, len: .2 + rnd() * .25, c: sc() }); }
  for (let i = 0; i < 16; i++) outL.push({ p: v3(lerp(-.56, .56, rnd()), LOFT.y0 - .02 - rnd() * .06, -BD - .12 - rnd() * .04), yaw: PI + (rnd() - .5) * .9, pitch: .9 + rnd() * .55, len: .26 + rnd() * .22, c: sc() });
  const si = stalks(inL, m.stalkIn), so = stalks(outL, m.stalk); si.name = 'stalksIn'; so.name = 'stalksOut'; G.add(si, so);

  // hay bales (rounded boxes with twine): at the back wall in three rows, at the sides
  const bale = (x, y, z, yaw) => { const g2 = uvm(box(1.0, .46, .5, .055, 2), 2, 1, rnd(), rnd()); paint(g2, pickc(COL.hay, rnd, .06), (px, py, pz, ny) => (.9 + .1 * ny) * (.94 + .12 * hash2(Math.round(px * 9), Math.round(py * 9 + pz * 5))));
    return [g2, ...[-.27, .27].map(tx => paint(box(.024, .476, .516, .008).translate(tx, 0, 0), '#8d7a52'))].map(q => q.rotateY(yaw).translate(x, y + .23, z)); };
  const BL = [[-2.3, 0, 2.95, 0], [-1.2, 0, 2.98, 0], [-.1, 0, 2.93, .04], [1.0, 0, 2.97, 0], [2.1, 0, 2.95, -.03], [-1.75, .46, 2.97, 0], [-.65, .46, 2.95, .05], [.5, .46, 2.98, 0], [1.6, .46, 2.94, -.04], [-.1, .92, 2.96, .03], [1.05, .92, 2.97, 0],
    [2.42, 0, .1, PI / 2 + .05], [2.42, 0, -1.0, PI / 2 - .06], [2.4, .46, -.45, PI / 2], [.1, 0, 2.3, .3], [-2.35, 0, .9, PI / 2], [-2.35, 0, -.25, PI / 2 + .04], [-2.3, .46, .3, PI / 2 + .1]];
  const bl = M(merge(BL.flatMap(b => bale(...b))), m.hayIn); bl.name = 'bales'; G.add(bl);

  // hay in the loft: a heap behind the gable opening
  const hg = new THREE.SphereGeometry(1, 26, 16), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), k = 1 + (fbm(x * 2.3 + 7, z * 2.3 + y * 1.7 + 3, 3) - .5) * .5; hp.setXYZ(i, x * k * 1.25, Math.max(y, -.12) * k * .82, z * k * .9); }
  hg.computeVertexNormals(); const heap = M(paint(uvm(hg, 4, 2).translate(-.05, 3.42, -BD + .95), COL.straw[0], (x, y, z) => .88 + .26 * fbm(x * 3 + 1, y * 3 + z * 2, 2)), m.straw); heap.name = 'loftHay'; G.add(heap);
  return G;
}

// ── SET ──────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  let sky = o.sky || null; const OR = originOf(o, 'barn');
  if (o.tune) for (const k in o.tune) if (k in K && isFinite(+o.tune[k])) K[k] = +o.tune[k];
  const S = L.STATES.fort_barn, G = new THREE.Group(), B = new THREE.Group(), m = mats(), rnd = util.rng(5571); G.name = 'barn'; G.position.set(...OR); G.add(B);
  // orientation: the sun in the barn's local axes comes PHI degrees east of the normal of the door gable
  const yaw = K.PHI * PI / 180 - Math.atan2(S.sun.x, -S.sun.z), sunL = S.sun.clone().applyAxisAngle(UP, -yaw).normalize(); B.rotation.y = yaw;
  const toW = (x, y, z) => v3(x, y, z).applyAxisAngle(UP, yaw).add(G.position), wyaw = a => a + yaw;

  // chest in the straw; beam target = top front edge at the west corner (local -0.36, 0.60, -0.28 of the chest x scale)
  const chest = makeChest(), cpos = v3(CHEST.x, -CHEST.sink, CHEST.z), T0 = v3(-.36, .60, -.28).multiplyScalar(CHEST.s).applyAxisAngle(UP, CHEST.yaw).add(cpos);
  chest.group.position.copy(cpos); chest.group.rotation.y = CHEST.yaw; chest.group.scale.setScalar(CHEST.s);
  const barn = makeBarn(sunL, T0); B.add(barn.group, chest.group, makeInside(chest));
  const bounce = new THREE.PointLight(new THREE.Color(1, .84, .56), K.BOUNCE, 7, 2); bounce.position.copy(T0).add(v3(-.55, -.28, .15)); bounce.name = 'strawBounce'; B.add(bounce);   // warm bounce from the sunlit straw

  // yard: wheelbarrow, pitchfork leaning on the gable, fence
  const barrow = makeBarrow(); barrow.position.set(1.5, 0, -7.05); barrow.rotation.y = -2.13; const fork = makeFork(); fork.position.set(2.0, 0, -BD - .5); fork.rotation.x = .25; B.add(barrow, fork);
  const FE = []; fence(FE, rnd, [[-4.55, -16.9], [-5.08, -13.97], [-5.44, -11.95], [-5.8, -9.93], [-6.15, -7.9], [-6.5, -5.9], [-6.8, -3.9], [-6.75, -1.9], [-5.2, -.7], [-3.32, -.5]]);
  fence(FE, rnd, [[3.32, -2.2], [5.3, -2.8], [7.3, -3.3], [9.3, -3.6], [11.2, -4.4], [12.2, -6.2], [12.6, -8.2], [12.6, -10.2], [12.2, -12.2]]);
  const fe = M(merge(FE), m.wood); fe.name = 'fence'; B.add(fe);

  // hens: four peck in the yard, a fifth sits on the chest lid
  const HEN = [[-.71, -6.72, 2.62, 0, .95], [-2.63, -6.74, -1.92, 1, .9], [-.48, -9.78, -1.22, 0, .88], [-2.92, -12.42, 2.88, 1, .97]], hens = HEN.map(([x, z, a, kind, sc]) => { const h = makeHen(kind, m.plain); h.group.position.set(x, H(x, z), z); h.group.rotation.y = a; h.group.scale.setScalar(sc); B.add(h.group); return h; });
  const sit = makeHen(0, m.plainIn); sit.legs.visible = false; sit.group.scale.setScalar(.9); sit.group.rotation.y = PI + .4; sit.group.position.set(-.2, chest.lid(-.06) - .09, -.06); chest.group.add(sit.group); hens.push(sit);

  // landscape and sky
  const fl = [[-4.31, -13.22], [-4.89, -12.30], [-4.61, -10.46], [4.6, -4.4], [6.0, -5.5]];
  B.add(makeGround(), makeFar(), makeGrass(ctx, Math.round(K.GRASS)), makeFlowers(fl));
  const fill = new THREE.HemisphereLight(0xffeccf, 0xcdb48a, K.FILL); fill.name = 'barnFill'; G.add(fill);
  const own = !sky; if (own) { const Sk = await ctx.optional('world/skies'); sky = Sk ? await Sk.build(ctx, { preset: o.skyPreset || 'cumulus_day', backdrop: false }) : await (await import('../world/sky_simple.js')).build(ctx, { state: 'mid' }); }
  if (!ctx.envs.fort_barn) { const keep = ctx.sunDir.clone(); ctx.sunDir.copy(S.sun); sky.bake('fort_barn'); ctx.sunDir.copy(keep); }                   // sky light for fort_barn (the dome reads ctx.sunDir)
  ctx.scene.add(G);

  // marks for puppets and cameras (world axes of the set)
  const gy = (x, z) => { const p = v3(x - OR[0], 0, z - OR[2]).applyAxisAngle(UP, -yaw); return H(p.x, p.z) + OR[1]; }, sp = (x, z, a) => ({ pos: toW(x, H(x, z), z), yaw: wyaw(a) });
  const cam = (p, t, fov) => [...toW(p[0], p[1] + H(p[0], p[2]), p[2]).toArray(), ...toW(...t).toArray(), fov];
  const spots = { yard: sp(.1, -5.7, Math.atan2(-6.1, -11.8)), chest: sp(1.10, .24, .21) };                                                  // in front of the doors facing the camera; in front of the chest facing it
  const cams = { main: cam([-6, 2.1, -17.5], [.08, .79, -3.85], 54), chest: cam([-1.9, 1.2, -1.3], [1.2, .5, 1.35], 44), wide: cam([-10.5, 4.6, -25.5], [.3, 2.8, -3], 60), side: cam([8.5, 2.6, -13.5], [-.4, 2.2, -2.2], 50) };

  // motion: pecking = two quick dips of the body and head, then looking around; all a pure function of t
  const PER = [2.4, 2.9, 2.6, 3.1], PH = [.10, .62, .30, .80], pk = u => (u < .2 ? Math.sin(PI * u / .2) ** 2 : u > .24 && u < .44 ? Math.sin(PI * (u - .24) / .2) ** 2 : 0), lk = u => (u > .5 ? Math.sin((u - .5) * 4 * PI) * sst(.5, .58, u) * sst(1, .92, u) : 0);
  const shadowAt = () => ctx.setShadowCenter(OR[0], OR[2]), onState = name => { if (name !== 'fort_barn') return; shadowAt(); ctx.defaultDome.visible = false; if (ctx.envs.fort_barn) ctx.scene.environment = ctx.envs.fort_barn; };
  ctx.onState.push(onState); if (ctx.state().replace(/_in$/, '') === 'fort_barn') onState('fort_barn');
  return { group: G, origin: OR, spots, cams, sky, groundY: gy, hens, sunLocal: sunL, yaw, shadowAt,
    update(t) { for (let i = 0; i < 4; i++) { const u = ((t / PER[i] + PH[i]) % 1 + 1) % 1, p = pk(u), h = hens[i]; h.tilt.rotation.x = .62 * p; h.head.rotation.x = .8 * p; h.head.rotation.y = .5 * lk(u); }
      sit.head.rotation.y = .45 * Math.sin(t * .9 + .6); sit.tilt.position.y = .13 + .004 * Math.sin(t * 2.1); if (own) sky.update(t); } };
}


// demo: 4 views (main, chest, wide, side) without people; focal plane per view [point, half depth (m), largest blur (px)]; &view=<name> pins one camera
export async function demo(ctx) {
  const b = await build(ctx), names = ['main', 'chest', 'wide', 'side'], pin = ctx.Q.get('view'); ctx.setState('fort_barn');
  if (ctx.Q.has('dbgcams')) console.warn('cams ' + JSON.stringify(b.cams));
  const FOC = { main: [b.spots.yard.pos, 6, 6], chest: [b.spots.chest.pos, 1.6, 8], wide: [b.spots.yard.pos, 12, 5], side: [b.spots.yard.pos, 8, 5] };
  return { dur: names.length, update(t) { const nm = pin && b.cams[pin] ? pin : names[Math.min(names.length - 1, Math.max(0, Math.floor(t + 1e-6)))], c = b.cams[nm]; ctx.setState('fort_barn');
    ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(FOC[nm][0].clone().setY(FOC[nm][0].y + 1), { range: FOC[nm][1], max: FOC[nm][2] }); b.update(t); } };
}
