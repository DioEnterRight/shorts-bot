// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_chamber.js: BEDCHAMBER AT NIGHT of the fort cluster (an old officer's room): canopy bed, nightstand with a candle and medicine bottles, coat stand with a coat and a bicorne, a chest, a rug.
// Room 4.6 (X) x 5 (Z) x 3 m of cream stone blocks (sets/fort_room.js): a window with bars in the EAST wall (moonlight, visible moon beam), a door in the south wall, beamed ceiling, plank floor.
// The bed's head is at the north wall; its east side is free for a standing figure. The candle on the nightstand is the main warm light. Units: metres, Y up, local origin = floor centre.
// build(ctx, { origin = ORIGIN.chamber ([4200, 0, 240]), candleShadow = true, moonBeam = .08 }) -> { group, origin, update(t), spots, cams, candle: { group, light, set(k, flick) }, room }.
//   The set adds itself to ctx.scene; no o.rot (the light state shines through the window in world axes).
//   spots (WORLD): sick (pos = hips on the mattress, pos.y = mattress height; put a puppet card in a sitting pose 0.555 m lower), visitor (standing at the east side), door,
//   envelope (centre of a letter held between two people, yaw toward the main camera). cams (WORLD): main (medium shot over the bed), hands (detail at the bedside), wide (room from the SW corner), stand (nightstand and coat stand).
// Parts (origin on the floor at the centre): bed(ctx), nightstand(ctx, { shadow }), candle(ctx, { I, shadow, len }), coatStand(ctx), chest(ctx).
// Light state fort_chamber: moon through the east window (shadow) + the candle (point light with shadow) + a warm bounce; the set builds ctx.envs.fort_chamber and re-centres the shadow map
//   on itself when the state is applied. No sky (the window shows a painted night sky with the moon).
// Demo: ?m=sets/fort_chamber (4 views: main, hands, wide, stand; &view=<name> pins one; &cs=0 no candle shadow).
// Example: const c = await build(ctx); ctx.setState('fort_chamber'); c.update(t);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import * as L from '../core/layout.js';
import { PAL, originOf, camAt } from './fort_layout.js';
import { Blocks, mats as stoneMats } from './fort_stone.js';
import { stoneRoom, makeEnv, windowView } from './fort_room.js';
import { additive } from '../props/lantern.js';
import { beam } from './fort_light.js';

const V3 = THREE.Vector3, V2 = THREE.Vector2, PI = Math.PI, { sst, lerp, fbm } = util;
const col = (hex, k = 0) => { const c = new THREE.Color(hex), l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), k); };   // colour with reduced saturation (post raises it about x 1.34)
export const RM = { w: 4.6, d: 5.0, h: 3.0 };
export const BED = { x: .55, z: -1.345, w: 1.5, len: 2.15, top: .60, hipX: .2, hipZ: -.41 };   // centre of the bed footprint (local), top of the mattress, hips of a figure in the bed (relative)
const WIN = { c: -1.85, w: .8, yb: 1.0, ys: 1.9, depth: .32 }, DOORO = { c: -1.25, w: 1.0, ys: 1.65 };
const K = { wood: col('#86603f'), woodD: col('#6b4c34'), woodL: col('#9c7752'), red: col('#ad4b42', .06), redD: col('#93403c', .06), white: col('#e9e3d6'), navy: col('#262d49', .2), gold: col('#c8a24c'), black: col('#27262d') };
export const CAMS = { main: [[-2.1, 1.52, -.06], [1.03, 1.12, -1.62], 54], hands: [[.1, 1.12, -.2], [1.42, .97, -1.5], 30], wide: [[-2.15, 2.1, 2.3], [.75, .95, -1.3], 62], stand: [[.2, 1.45, .9], [1.75, 1.05, -2.1], 44] };

// ── helpers: meshes, vertex colour, wood grain ─────────────────────────
const M = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const clean = g => { const y = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) y.deleteAttribute(k);
  if (!y.attributes.color) y.setAttribute('color', new THREE.BufferAttribute(new Float32Array(y.attributes.position.count * 3).fill(1), 3)); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(clean), false);
const box = (sx, sy, zParam, x = 0, y = 0, z = 0, r = .01, seg = 2) => new RoundedBoxGeometry(sx, sy, zParam, seg, Math.min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new V2(Math.max(p[0], 1e-4), p[1])), seg);
const paint = (g, base, fn) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), a = new V3(), b = new V3();
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); const k = fn ? fn(a, b) : 1; c[i * 3] = base.r * k; c[i * 3 + 1] = base.g * k; c[i * 3 + 2] = base.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
// wood UV: the grain (texture streaks run along V) follows the axis `along`
const grainUV = (g, along = 'y') => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), a = along === 'x' ? 0 : along === 'y' ? 1 : 2, o = [0, 1, 2].filter(j => j !== a);
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], m = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], b = m[o[0]] > m[o[1]] ? o[1] : o[0]; uv[i * 2] = q[b] * 1.9 + q[a] * .03; uv[i * 2 + 1] = q[a] * .6; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
// wooden part: grain + painted variation + lighter worn edge (vertices on the rounding)
const wd = (g, along = 'y', base = K.wood, tone = 1) => paint(grainUV(g, along), base, (p, n) => tone * (1 + .24 * sst(.985, .8, Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)))) * (.9 + .2 * fbm(p.x * 2.3 + p.z * 1.1 + 1.7, p.y * 1.3 + p.z * 2.1, 2)));
// grid nu x nv from a function f(u, v) -> [x, y, z, k = colour multiplier, colour = base]
function surf(nu, nv, f, { base = K.white, ru = 1, rv = 1 } = {}) {
  const N = (nu + 1) * (nv + 1), pos = new Float32Array(N * 3), cl = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [];
  for (let j = 0, n = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, n++) { const q = f(i / nu, j / nv), k = q[3] ?? 1, c = q[4] || base; pos[n * 3] = q[0]; pos[n * 3 + 1] = q[1]; pos[n * 3 + 2] = q[2]; cl[n * 3] = c.r * k; cl[n * 3 + 1] = c.g * k; cl[n * 3 + 2] = c.b * k; uv[n * 2] = i / nu * ru; uv[n * 2 + 1] = j / nv * rv; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// board with an arched top (bed head): width w, y0..y1 at the sides, `rise` higher in the middle, thickness t (centre at z = 0)
const board = (w, y0, y1, rise, t, bv = .008) => { const s = new THREE.Shape(); s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y1); s.bezierCurveTo(w / 2 - .1, y1 + rise * .25, w * .22, y1 + rise, 0, y1 + rise); s.bezierCurveTo(-w * .22, y1 + rise, -w / 2 + .1, y1 + rise * .25, -w / 2, y1); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: t - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -t / 2 + bv); };

let _m = null;
function mats() {
  if (_m) return _m;
  const rnd = util.rng(5518), std = o => new THREE.MeshStandardMaterial(o);
  // wood grain: light base, darker and lighter streaks along V (the vertices give the colour)
  const grain = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ece5db'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { const x = rnd() * w, ph = rnd() * 6, am = 1 + rnd() * 3, k = 1 + Math.floor(rnd() * 2); g.strokeStyle = rnd() > .45 ? `rgba(62,38,20,${.06 + rnd() * .16})` : `rgba(255,246,228,${.07 + rnd() * .12})`; g.lineWidth = .6 + rnd() * 2.6;
      g.beginPath(); for (let y = -16; y <= h + 16; y += 16) g.lineTo(x + Math.sin(y * .02454 * k + ph) * am, y); g.stroke(); } }, { repeat: true });
  const woodN = util.heightTex(128, util.per((x, y) => fbm(x * 6, y * .5, 3), 8), 2.0).normalMap;
  const clothN = util.heightTex(128, util.per((x, y) => fbm(x, y, 3), 28), 1.8).normalMap;
  // ceiling boards: 18 boards along U, joints and a tone per board
  const planks = util.canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 18; i++) { const t = 196 + Math.floor(rnd() * 44); g.fillStyle = `rgb(${t},${t - 8},${t - 18})`; g.fillRect(i * w / 18, 0, w / 18 + 1, h); }
    for (let i = 0; i < 260; i++) { const x = rnd() * w; g.strokeStyle = `rgba(50,30,16,${.05 + rnd() * .12})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - .5) * 8, h); g.stroke(); }
    g.fillStyle = 'rgba(24,14,8,.7)'; for (let i = 0; i <= 18; i++) g.fillRect(i * w / 18 - 2, 0, 4, h); });
  const glow = util.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(.22, 'rgba(255,176,96,.5)'); gr.addColorStop(.6, 'rgba(255,134,52,.14)'); gr.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  // rug: muted red field, dark blue border, ochre line and a lozenge, fringes on the short sides
  const rug = util.canvasTex(256, 424, (g, w, h) => { g.fillStyle = '#d9ceb4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9ad92'; g.lineWidth = 2; for (let x = 4; x < w; x += 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 14); g.moveTo(x, h - 14); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = '#3d4254'; g.fillRect(0, 12, w, h - 24); g.fillStyle = '#b79a62'; g.fillRect(20, 32, w - 40, h - 64); g.fillStyle = '#8a434a'; g.fillRect(26, 38, w - 52, h - 76);
    for (let i = 0; i < 60; i++) { const x = 26 + rnd() * (w - 52), y = 38 + rnd() * (h - 76), r = 16 + rnd() * 40, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() > .5 ? 'rgba(170,96,96,.2)' : 'rgba(84,36,44,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const dia = (r, c) => { g.beginPath(); g.moveTo(w / 2, h / 2 - r * 1.5); g.lineTo(w / 2 + r, h / 2); g.lineTo(w / 2, h / 2 + r * 1.5); g.lineTo(w / 2 - r, h / 2); g.closePath(); g.fillStyle = c; g.fill(); }; dia(66, '#b79a62'); dia(54, '#3d4254'); dia(30, '#c9b48a');
    g.fillStyle = '#b79a62'; for (const [x, y] of [[52, 70], [w - 52, 70], [52, h - 70], [w - 52, h - 70]]) { g.beginPath(); g.arc(x, y, 12, 0, 6.3); g.fill(); } });
  _m = {
    wood: std({ vertexColors: true, map: grain, normalMap: woodN, normalScale: new V2(.5, .5), roughness: .68, metalness: 0 }),
    floor: std({ vertexColors: true, map: grain, normalMap: woodN, normalScale: new V2(.35, .35), roughness: .8, metalness: 0 }),
    ceil: std({ color: col('#917560'), map: planks, roughness: .88, metalness: 0 }),
    cloth: std({ vertexColors: true, normalMap: clothN, normalScale: new V2(.3, .3), roughness: .94, metalness: 0, side: THREE.DoubleSide }),
    rug: std({ map: rug, normalMap: clothN, normalScale: new V2(.5, .5), roughness: .96, metalness: 0 }),
    brass: std({ color: PAL.brass, roughness: .44, metalness: .55 }), gold: std({ color: K.gold, roughness: .5, metalness: .4 }),
    iron: std({ color: '#23252e', roughness: .72, metalness: .2 }), felt: std({ color: K.black, roughness: .9, metalness: 0 }),
    wax: std({ color: '#efe4c6', roughness: .6, metalness: 0, emissive: new THREE.Color('#ff9c48'), emissiveIntensity: .22 }),
    bottleB: std({ color: col('#6d4a2a', .1), roughness: .3, metalness: 0 }), bottleG: std({ color: col('#4c6a55', .15), roughness: .3, metalness: 0 }), jar: std({ color: '#e6e0d2', roughness: .45, metalness: 0 }), cork: std({ color: PAL.woodLight, roughness: .9, metalness: 0 }),
    label: std({ color: PAL.parchment, roughness: .9, metalness: 0 }),
    glowTex: glow,
  };
  _m.cloth.normalMap.repeat.set(1, 1);
  return _m;
}

// ── cloth ────────────────────────────────────────────────────────────────
// blanket: cross-section over the bed (falls at the sides with a rounded shoulder), legs of a figure under it, soft wrinkles; a white folded band at the head
function blanketGeo({ hx, z0, z1, top, drop = .37 }) {
  const rc = .075, flat = hx - rc, arc = PI / 2 * rc, Lh = flat + arc + drop, gx = BED.hipX, gz = BED.hipZ;
  const legs = (x, z) => { const a = Math.exp(-(((x - gx) / .21) ** 2)), along = sst(gz - .24, gz + .02, z) * sst(.52, .26, z), knee = .13 + .045 * Math.exp(-(((z - (gz + .34)) / .17) ** 2)); return a * along * knee + .17 * Math.exp(-(((x - gx) / .1) ** 2) - (((z - .45) / .075) ** 2)); };
  return surf(104, 100, (u, v) => { const z = lerp(z0, z1, v), q = u * 2 - 1, sg = q < 0 ? -1 : 1, d = Math.abs(q) * Lh; let x, y, k = 1;
    const onTop = 1 - sst(flat - .14, flat + arc * .6, d), band = 1 - sst(z0 + .15, z0 + .165, z);
    if (d <= flat) { x = sg * d; y = top; } else if (d <= flat + arc) { const f = (d - flat) / rc; x = sg * (flat + rc * Math.sin(f)); y = top - rc * (1 - Math.cos(f)); }
    else { const e = d - flat - arc, hang = e / drop, pl = .5 + .5 * Math.sin(z * 7.3 + sg * .7 + 2.2 * fbm(z * 1.3 + 4, sg + 2, 2)); x = sg * (hx + hang * (.015 + .075 * pl)); y = top - rc - e * (1 + .1 * Math.sin(z * 6.1 + sg * 1.3) + .05 * Math.sin(z * 14.7 + 2)); k *= .7 + .38 * pl * hang + .26 * (1 - hang); }
    const wr = .05 * (fbm(x * 2.5 + 7, z * 1.9 + 1, 3) - .5) * 2 + .02 * Math.sin((x * .9 + z) * 8 + 3 * fbm(x * 2 + 3, z * 2, 2)) + .017 * Math.sin(x * 13 + 2.2 * Math.sin(z * 2.3 + 1)) + .012 * Math.sin(z * 15 + x * 5) * Math.exp(-(((x - gx) / .4) ** 2));
    y += legs(x, z) * onTop + Math.max(wr + .055, 0) * onTop + .011 * Math.exp(-(((z - (z0 + .16)) / .022) ** 2)) * onTop - .035 * sst(z0 + .05, z0, z) - .03 * sst(z1 - .09, z1, z) * onTop;
    k *= (.9 + .2 * fbm(x * 2.2 + 3, z * 2.2 + (onTop < .5 ? 5 : 0), 3)) * (1 + Math.max(-1, Math.min(1, wr / .05)) * .24 * onTop);
    return [x, y, z, band > .5 ? k * .98 : k, band > .5 ? K.white : K.red]; }, { ru: 4, rv: 4 });
}
// pillow: a sphere reshaped into a puffed rectangle with pointed corners and a seam around it
function pillow(w, h, t, seed = 1) {
  const g = new THREE.SphereGeometry(1, 40, 26), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ro = Math.min(1, Math.hypot(x, y)), a = Math.atan2(y, x), R = Math.pow(Math.pow(Math.abs(Math.cos(a)), 4.5) + Math.pow(Math.abs(Math.sin(a)), 4.5), -1 / 4.5), cr = Math.pow(Math.abs(Math.sin(2 * a)), 2) * ro * ro;
    const X = ro * R * Math.cos(a) * w / 2, Y = ro * R * Math.sin(a) * h / 2, Z = Math.sign(z) * t / 2 * Math.pow(1 - ro * ro, .62) * (1 - .45 * cr) + .012 * (fbm(X * 6 + seed, Y * 6, 2) - .5) * (1 - ro);
    p.setXYZ(i, X, Y, Z); const k = (.92 + .14 * fbm(X * 4 + seed * 3, Y * 4 + Z * 9, 3)) * (1 - .16 * Math.pow(ro, 7)); c[i * 3] = K.white.r * k; c[i * 3 + 1] = K.white.g * k; c[i * 3 + 2] = K.white.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
// gathered curtain at a post: closed sheet with folds (lobes around), spread at the top along the frame, tied at the waist with a cord. X axis =
function drape({ y0 = .30, y1 = 2.2, tie = 1.2, spread = .58, seed = 1 } = {}) {
  const n = 11, tp = (tie - y0) / (y1 - y0);
  return surf(88, 60, (u, v) => { const y = lerp(y0, y1, v), up = v > tp ? (v - tp) / (1 - tp) : 0, dn = v < tp ? (tp - v) / tp : 0, th = u * 2 * PI + PI / 2;
    const a = up ? lerp(.072, spread / 2, Math.pow(up, 1.3)) : lerp(.072, .15, sst(0, .7, dn)), b = up ? lerp(.06, .04, up) : lerp(.06, .095, sst(0, .8, dn)), cx = up ? lerp(.075, spread / 2 + .03, Math.pow(up, 1.3)) : lerp(.075, .11, dn), dp = .012 + .03 * Math.min(1, (up + dn) * 2.4);
    const lobe = Math.cos(n * th + seed * 1.7 + .7 * Math.sin(y * 2.1 + seed)) + .35 * Math.cos(3 * th + y * 1.6 + seed), nx = b * Math.cos(th), nz = a * Math.sin(th), nl = Math.hypot(nx, nz) || 1;
    return [cx + a * Math.cos(th) + nx / nl * dp * lobe, y - (v === 0 ? .025 * lobe : 0), b * Math.sin(th) + nz / nl * dp * lobe, (.78 + .2 * (lobe * .5 + .5)) * (.9 + .2 * fbm(th * 1.5 + seed, y * 1.3, 2)) * (.86 + .14 * sst(0, .25, v))]; }, { base: K.redD, ru: 5, rv: 5 });
}
// valance of the canopy: a band with scallops and a gold edge, hangs down from y = 0, runs along +X
function valance(len, seed = 1) { const ns = Math.max(2, Math.round(len / .27));
  return surf(Math.round(len * 64), 10, (u, v) => { const w = .5 - .5 * Math.cos(2 * PI * u * ns), pl = Math.sin(2 * PI * u * ns * 2 + seed);
    return [u * len, -v * (.165 + .06 * w), .012 * v + .016 * v * pl, v > .87 ? 1 : (.84 + .16 * (pl * .5 + .5) * v + .1 * (1 - v)) * (.92 + .16 * fbm(u * len * 3 + seed, v * 2, 2)), v > .87 ? K.gold : K.redD]; }, { base: K.redD, ru: len * 3, rv: 1 }); }

// ── canopy bed ───────────────────────────────────────────────────────────
// bed(ctx) -> { group, top }: origin at the centre of the footprint on the floor, head toward -Z; top = mattress height
export function bed(ctx) {
  const m = mats(), G = new THREE.Group(), hx = BED.w / 2 - .06, hz = BED.len / 2 - .06, top = BED.top, wood = [], cloth = []; G.name = 'bed';
  const post = () => merge([wd(box(.115, .64, .115, 0, .32, 0, .012)), wd(lathe([[0, .64], [.052, .64], [.056, .66], [.05, .69], [.04, .71], [.058, .80], [.06, .86], [.046, .98], [.036, 1.12], [.034, 1.30], [.045, 1.33], [.045, 1.36], [.034, 1.39], [.03, 1.75], [.03, 2.02], [.043, 2.05], [.043, 2.08], [.03, 2.10]])),
    wd(box(.108, .18, .108, 0, 2.185, 0, .012)), wd(lathe([[0, 2.27], [.03, 2.27], [.035, 2.285], [.022, 2.30], [.04, 2.33], [.047, 2.36], [.037, 2.395], [.012, 2.412], [0, 2.416]], 16))]);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) wood.push(post().translate(sx * hx, 0, zParam * hz));
  for (const sx of [-1, 1]) { wood.push(wd(box(.046, .24, 2 * hz - .1, sx * hx, .38, 0, .012), 'z')); wood.push(wd(box(.06, .1, 2 * hz - .09, sx * hx, 2.19, 0, .012), 'z')); }
  for (const zParam of [-1, 1]) wood.push(wd(box(2 * hx - .09, .1, .06, 0, 2.19, zParam * hz, .012), 'x'));
  // ends: head board with an arch and a raised panel, a lower board at the feet
  wood.push(wd(board(2 * hx - .1, .26, 1.22, .2, .05), 'x').translate(0, 0, -hz), wd(board(2 * hx - .36, .64, 1.1, .17, .024), 'x', K.wood, 1.14).translate(0, 0, -hz + .03));
  wood.push(wd(board(2 * hx - .1, .26, .74, .1, .05), 'x').translate(0, 0, hz), wd(board(2 * hx - .36, .34, .64, .08, .024), 'x', K.wood, 1.14).translate(0, 0, hz + .03));
  G.add(M(merge(wood), m.wood));
  // mattress with a sheet, pillows, blanket
  cloth.push(paint(box(2 * hx - .07, .22, 2 * hz - .09, 0, top - .11, 0, .07, 5), K.white, p => .9 + .16 * fbm(p.x * 3 + 2, p.z * 3, 3)));
  const zp = -hz + .06;   // face of the head board
  cloth.push(pillow(.70, .46, .19, 1).rotateX(-.42).translate(BED.hipX - .06, top + .23, zp + .106), pillow(.66, .44, .18, 2).rotateX(-.8).rotateY(.1).translate(BED.hipX - .02, top + .183, zp + .222), pillow(.56, .4, .16, 3).rotateX(-PI / 2 + .1).rotateY(-.25).translate(-.36, top + .07, zp + .3));
  cloth.push(blanketGeo({ hx: hx + .055, z0: -.63, z1: hz - .08, top: top + .014 }));
  // canopy: roof cloth, valances on three sides, a back curtain behind the head board, gathered curtains at the four posts
  cloth.push(paint(box(2 * hx + .1, .024, 2 * hz + .1, 0, 2.262, 0, .01), K.redD, p => .8 + .2 * fbm(p.x * 2, p.z * 2, 2)));
  cloth.push(valance(2 * hz + .14, 1).rotateY(-PI / 2).translate(-hx - .062, 2.262, -hz - .07), valance(2 * hz + .14, 2).rotateY(PI / 2).translate(hx + .062, 2.262, hz + .07), valance(2 * hx + .14, 3).translate(-hx - .07, 2.262, hz + .062));
  cloth.push(surf(60, 12, (u, v) => { const x = lerp(-hx + .05, hx - .05, u), pl = Math.sin(x * 26 + 1.3 * Math.sin(v * 2.4)); return [x, lerp(1.16, 2.2, v), -hz - .06 + .022 * pl, (.74 + .2 * (pl * .5 + .5)) * (.9 + .2 * fbm(x * 3, v * 2, 2))]; }, { base: K.redD, ru: 5, rv: 3 }));
  cloth.push(drape({ seed: 1 }).rotateY(-PI / 2).translate(-hx, 0, -hz + .05), drape({ seed: 2 }).rotateY(-PI / 2).translate(hx, 0, -hz + .05), drape({ seed: 3, spread: .34 }).translate(-hx + .05, 0, hz), drape({ seed: 4, spread: .26 }).rotateY(PI).translate(hx - .05, 0, hz));
  G.add(M(merge(cloth), m.cloth));
  // cords with a tassel on the curtains
  const cords = []; for (const [x, z, ry] of [[-hx, -hz + .05, -PI / 2], [hx, -hz + .05, -PI / 2], [-hx + .05, hz, 0], [hx - .05, hz, PI]]) {
    cords.push(new THREE.TorusGeometry(.078, .011, 8, 28).rotateX(PI / 2).scale(1.12, 1, .92).translate(.078, 1.2, 0).rotateY(ry).translate(x, 0, z), lathe([[0, 0], [.02, .004], [.024, .05], [.012, .085], [.01, .1], [0, .104]], 12).translate(.16, 1.07, 0).rotateY(ry).translate(x, 0, z)); }
  G.add(M(merge(cords), m.gold));
  return { group: G, top };
}

// ── nightstand, candle, glass, medicine ────────────────────────────────
// candle(ctx, { I, shadow }) -> { group, light, set(k, flick) }: brass candlestick with a handle, wax candle, flame (emissive material) and
export function candle(ctx, { I = 4.0, shadow = true, len = .34 } = {}) {
  const m = mats(), G = new THREE.Group(), wy = .05 + len, fy = wy + .036; G.name = 'candle';
  G.add(M(merge([lathe([[0, 0], [.07, 0], [.078, .006], [.08, .016], [.074, .02], [.06, .012], [.028, .012], [.024, .02], [.022, .05], [.027, .056], [.027, .062], [.016, .064], [0, .064]], 28), new THREE.TorusGeometry(.024, .0065, 8, 20).rotateY(PI / 2).translate(.094, .03, 0)]), m.brass));
  G.add(M(lathe([[0, .05], [.0135, .05], [.0135, wy - .004], [.0145, wy], [.012, wy + .007], [.006, wy + .009], [0, wy + .006]], 16), m.wax), M(new THREE.CylinderGeometry(.0016, .0016, .016, 5).translate(0, wy + .012, 0), m.iron, false));
  const flame = new THREE.Mesh(lathe([[0, 0], [.007, .005], [.0105, .016], [.0085, .03], [.004, .044], [0, .054]], 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.0, 2.4) })); flame.position.y = fy - .016; G.add(flame);
  const halo = (size, a) => { const s = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: m.glowTex, color: new THREE.Color(1, .64, .32), opacity: a, depthTest: true }))); s.scale.setScalar(size); s.position.y = fy + .01; s.renderOrder = 5; G.add(s); return s; };
  const h1 = halo(.42, .5), h2 = halo(1.25, .17);
  const light = new THREE.PointLight(new THREE.Color(1, .64, .34), I, 0, 2); light.position.y = fy + .03; G.add(light);
  if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .03; light.shadow.camera.near = .05; light.shadow.camera.far = 9; light.shadow.radius = 5; }
  return { group: G, light, flame, set(k, flick = 1) { light.intensity = I * k * flick; flame.scale.set(1, .9 + .1 * flick * Math.min(k, 1.2), 1); flame.visible = k > .02; h1.material.opacity = .5 * Math.min(k, 1.3) * flick; h2.material.opacity = .17 * Math.min(k, 1.3) * flick; } };
}
// nightstand(ctx, opt) -> { group, top, candle }: cabinet with a drawer and a door (front toward +Z), on it a candle, a glass of water and three small bottles
export function nightstand(ctx, opt = {}) {
  const m = mats(), G = new THREE.Group(), W = .46, D = .40, top = .74, wood = []; G.name = 'nightstand';
  wood.push(wd(box(W, .56, D, 0, .42, 0, .014), 'y', K.woodL), wd(box(W + .05, .036, D + .05, 0, top - .018, 0, .012), 'x', K.woodL, 1.08), wd(box(W + .03, .03, D + .03, 0, .15, 0, .01), 'x', K.woodL, .9));
  wood.push(wd(box(W - .09, .13, .016, 0, .605, D / 2 + .004, .008), 'x', K.woodL, 1.12), wd(box(W - .09, .3, .016, 0, .355, D / 2 + .004, .008), 'y', K.woodL, 1.12));
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) wood.push(wd(lathe([[0, 0], [.026, 0], [.034, .02], [.036, .06], [.028, .1], [.03, .14], [0, .14]], 14), 'y', K.woodL, .9).translate(sx * (W / 2 - .045), 0, zParam * (D / 2 - .045)));
  G.add(M(merge(wood), m.wood), M(merge([new THREE.SphereGeometry(.017, 12, 8).translate(0, .605, D / 2 + .024), new THREE.SphereGeometry(.015, 12, 8).translate(-.12, .36, D / 2 + .022)]), m.brass));
  const c = candle(ctx, opt); c.group.position.set(.0, top, .08); G.add(c.group);
  // glass of water (glass and water surface transparent, they keep the scene alpha)
  const gl = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#dbe9f0', roughness: .12, metalness: 0, opacity: .36, side: THREE.DoubleSide })), wa = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#a9c6da', roughness: .1, metalness: 0, opacity: .55 }));
  const glass = new THREE.Group(); glass.add(M(lathe([[0, .003], [.03, .003], [.036, .1], [.034, .1], [.0285, .008], [0, .008]], 20), gl, false), M(new THREE.CylinderGeometry(.0325, .029, .062, 20).translate(0, .04, 0), wa, false)); glass.position.set(.16, top, .12); G.add(glass);
  // medicine: a brown and a green bottle with a cork and a label, a white jar
  const bottle = (r, h) => lathe([[0, 0], [r, 0], [r + .002, .006], [r + .002, h * .62], [r * .8, h * .74], [.011, h * .8], [.011, h * .95], [.014, h * .96], [.014, h], [0, h]], 16), lab = (r, h) => new THREE.CylinderGeometry(r + .0035, r + .0035, h * .3, 16, 1, true).translate(0, h * .36, 0), crk = h => new THREE.CylinderGeometry(.01, .009, .022, 10).translate(0, h + .008, 0);
  const put = (g, mat, x, z) => { const o = M(g, mat); o.position.set(x, top, z); G.add(o); };
  put(bottle(.026, .14), m.bottleB, .12, -.1); put(lab(.026, .14), m.label, .12, -.1); put(crk(.14), m.cork, .12, -.1);
  put(bottle(.021, .11), m.bottleG, -.01, -.12); put(lab(.021, .11), m.label, -.01, -.12); put(crk(.11), m.cork, -.01, -.12);
  put(lathe([[0, 0], [.03, 0], [.033, .01], [.033, .05], [.036, .054], [.036, .062], [.012, .066], [0, .066]], 16), m.jar, -.15, -.11);
  return { group: G, top, candle: c };
}

// ── coat stand with a coat and a bicorne (front toward +Z) ──────────────────────
export function coatStand(ctx) {
  const m = mats(), G = new THREE.Group(), wood = [], gold = []; G.name = 'coatStand';
  wood.push(wd(lathe([[0, 0], [.034, 0], [.034, .09], [.024, .15], [.021, 1.0], [.021, 1.67], [.03, 1.69], [.032, 1.715], [.021, 1.74], [0, 1.75]], 14), 'y', K.woodD));
  for (let i = 0; i < 3; i++) wood.push(wd(box(.3, .04, .05, .15, .02, 0, .014), 'x', K.woodD).rotateY(i * 2 * PI / 3 + .52), wd(new THREE.SphereGeometry(.033, 10, 8).translate(.3, .028, 0), 'x', K.woodD).rotateY(i * 2 * PI / 3 + .52));
  G.add(M(merge(wood), m.wood));
  // coat: a shell around the pole (shoulders, waist, flared skirt with folds, standing collar), colour and gold trim in the vertices
  const TAB = [[.64, .245, .135], [.82, .225, .125], [1.06, .168, .096], [1.26, .196, .106], [1.42, .226, .1], [1.486, .236, .092], [1.515, .165, .078], [1.535, .078, .064], [1.6, .07, .06]], y0 = TAB[0][0], y1 = TAB[TAB.length - 1][0];
  const pr = y => { let i = 0; while (i < TAB.length - 2 && y > TAB[i + 1][0]) i++; const f = sst(0, 1, (y - TAB[i][0]) / (TAB[i + 1][0] - TAB[i][0])); return [lerp(TAB[i][1], TAB[i + 1][1], f), lerp(TAB[i][2], TAB[i + 1][2], f)]; }, sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const coat = surf(72, 44, (u, v) => { const y = lerp(y0, y1, Math.pow(v, .85)), [a, b] = pr(y), th = u * 2 * PI - PI / 2, sk = sst(1.1, .64, y), fold = Math.cos(10 * th + 1) * .5 + .5, r = 1 + .075 * sk * (fold - .5) * 2, fr = Math.exp(-((Math.abs(th - PI / 2) / .05) ** 2));
    const collar = y > 1.582 || (y > 1.535 && y < 1.545), hem = y < .665;
    return [a * r * sp(Math.cos(th), .78), y - (v === 0 ? .012 * (fold - .5) : 0), b * r * sp(Math.sin(th), .78), collar || hem ? 1 : (.84 + .22 * fbm(th * 2 + 3, y * 3, 3)) * (1 - .2 * sk * (1 - fold)) * (1 - .5 * fr), collar || hem ? K.gold : K.navy]; }, { base: K.navy, ru: 5, rv: 4 });
  const cl = [coat]; for (const s of [-1, 1]) cl.push(paint(new THREE.CylinderGeometry(.05, .06, .62, 16, 6).rotateZ(s * .075).translate(s * .262, 1.165, .012), K.navy, p => .82 + .24 * fbm(p.y * 4 + s, p.z * 9, 2)), paint(new THREE.SphereGeometry(.064, 14, 10).translate(s * .236, 1.462, .008), K.navy, () => .95),
    paint(new THREE.CylinderGeometry(.064, .066, .075, 16).rotateZ(s * .075).translate(s * .286, .86, .012), K.gold, () => 1));
  G.add(M(merge(cl), m.cloth));
  // buttons in two rows, epaulettes with fringes
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 1.13 + i * .058, [, b] = pr(y); gold.push(new THREE.SphereGeometry(.0125, 10, 8).scale(1, 1, .6).translate(s * .048, y, b * .985 + .004)); }
  for (const s of [-1, 1]) { gold.push(new THREE.SphereGeometry(1, 18, 12).scale(.092, .017, .066).translate(s * .2, 1.506, .004));
    const fr = new THREE.CylinderGeometry(.064, .072, .085, 44, 3, true), p = fr.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .09 * Math.cos(11 * a); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k * .92); } fr.computeVertexNormals(); gold.push(fr.translate(s * .25, 1.462, .004), new THREE.TorusGeometry(.066, .011, 8, 24).rotateX(PI / 2).scale(1, 1, .92).translate(s * .25, 1.5, .004)); }
  // bicorne: a crescent extruded to a thickness, pinched at the top; gold trim along the top edge, a plain gold cockade, a white plume
  const hs = new THREE.Shape(); hs.moveTo(-.28, .035); hs.bezierCurveTo(-.2, -.02, -.08, -.03, 0, -.03); hs.bezierCurveTo(.08, -.03, .2, -.02, .28, .035); hs.bezierCurveTo(.2, .11, .11, .2, 0, .2); hs.bezierCurveTo(-.11, .2, -.2, .11, -.28, .035);
  const hat = new THREE.ExtrudeGeometry(hs, { depth: .1, bevelEnabled: true, bevelThickness: .014, bevelSize: .012, bevelSegments: 3, curveSegments: 20, steps: 4 }).translate(0, 0, -.05), hp = hat.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setZ(i, hp.getZ(i) * lerp(1.15, .2, sst(-.03, .2, hp.getY(i))) * (1 - .55 * sst(.12, .28, Math.abs(hp.getX(i))))); hat.computeVertexNormals();
  const HY = 1.775, edge = s => new THREE.TubeGeometry(new THREE.CubicBezierCurve3(new V3(s * .28, .04, 0), new V3(s * .2, .115, 0), new V3(s * .11, .207, 0), new V3(0, .207, 0)), 20, .0095, 8);
  const hatG = new THREE.Group(); hatG.add(M(hat, m.felt), M(merge([edge(1), edge(-1), new THREE.CylinderGeometry(.03, .03, .01, 16).rotateX(PI / 2).translate(.0, .07, .062), new THREE.SphereGeometry(.012, 8, 6).translate(0, .07, .07)]), m.gold));
  const pl = lathe([[0, 0], [.014, .01], [.03, .05], [.042, .11], [.038, .16], [.022, .205], [0, .225]], 18), pp = pl.attributes.position; for (let i = 0; i < pp.count; i++) { const a = Math.atan2(pp.getZ(i), pp.getX(i)), k = 1 + .16 * Math.cos(6 * a + pp.getY(i) * 30); pp.setXYZ(i, pp.getX(i) * k + pp.getY(i) * pp.getY(i) * 1.6, pp.getY(i), pp.getZ(i) * k * .7); } pl.computeVertexNormals();
  hatG.add(M(paint(pl, K.white, p => .9 + .14 * fbm(p.x * 30, p.y * 30, 2)).translate(.02, .17, 0), m.cloth)); hatG.position.y = HY; hatG.rotation.z = -.06; G.add(hatG, M(merge(gold), m.gold));
  return { group: G };
}

// ── chest (front toward +Z): body, arched lid, iron bands, brass lock ─
export function chest(ctx) {
  const m = mats(), G = new THREE.Group(), W = .96, D = .42, H = .36; G.name = 'chest';
  const lidS = (d, r) => { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.bezierCurveTo(d / 2, r * 1.3, -d / 2, r * 1.3, -d / 2, 0); return s; }, lid = (w, d, r) => new THREE.ExtrudeGeometry(lidS(d, r), { depth: w - .02, bevelEnabled: true, bevelThickness: .01, bevelSize: .008, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -w / 2 + .01).rotateY(PI / 2);
  G.add(M(merge([wd(box(W, H, D, 0, H / 2 + .03, 0, .016), 'x', K.woodL, .92), wd(lid(W + .02, D + .02, .15), 'x', K.woodL, 1.0).translate(0, H + .035, 0), wd(box(W - .06, .04, D - .06, 0, .02, 0, .01), 'x', K.woodD)]), m.wood));
  const iron = []; for (const x of [-.36, 0, .36]) iron.push(box(.05, H + .012, D + .014, x, H / 2 + .03, 0, .005), lid(.05, D + .034, .158).translate(x, H + .035, 0));
  G.add(M(merge(iron), m.iron), M(merge([box(.09, .1, .014, 0, H - .02, D / 2 + .012, .006), new THREE.TorusGeometry(.022, .005, 6, 16).translate(0, H - .075, D / 2 + .02)]), m.brass));
  return { group: G };
}

// ── set ──────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const candleShadow = o.candleShadow ?? ctx.Q.get('cs') !== '0', OR = originOf(o, 'chamber');
  const m = mats(), sm = stoneMats(), G = new THREE.Group(), { w, d, h } = RM; G.name = 'fortChamber'; G.position.set(...OR); ctx.scene.add(G);
  // stone walls with openings: window in the east wall (moonlight), door in the south
  const B = new Blocks(5518), R = stoneRoom(ctx, B, { w, d, h, openings: [{ wall: 'E', c: WIN.c, w: WIN.w, yb: WIN.yb, ys: WIN.ys, depth: WIN.depth }, { wall: 'S', c: DOORO.c, w: DOORO.w, yb: 0, ys: DOORO.ys, depth: .4 }] });
  G.add(R.group, B.mesh(sm.block)); const [ow, od] = R.openings;
  // plank floor (along Z), ceiling of boards and dark beams
  const F = new Blocks(5519, { tile: 1.1, r: .006, seg: 1, wear: .1 }), FC = ['#b59b7c', '#aa9072', '#bca283', '#a3896c', '#b09677'].map(x => col(x, .1)), bw = w / 20;
  for (let i = 0; i < 20; i++) { let z = -d / 2; const x = -w / 2 + (i + .5) * bw; while (z < d / 2 - 1e-3) { let l = lerp(1.3, 2.6, F.rnd()); if (d / 2 - (z + l) < .7) l = d / 2 - z; F.box(new THREE.Matrix4().makeTranslation(x, -.02 - F.rnd() * .003, z + l / 2), bw - .007, .04, l - .007, FC[Math.floor(F.rnd() * FC.length) % FC.length], .006); z += l; } }
  G.add(F.mesh(m.floor, 'floorBoards'), M(new THREE.PlaneGeometry(w, d).rotateX(PI / 2).translate(0, h - .003, 0), m.ceil, false));
  const beams = []; for (const z of [-2, -1, 0, 1, 2]) beams.push(wd(box(w, .2, .17, 0, h - .1, z, .02), 'x', K.woodD, .95)); G.add(M(merge(beams), m.wood));
  const rug = M(box(.9, .016, 1.5, 0, .008, 0, .007), m.rug, false); rug.position.set(-.82, 0, -1.2); rug.rotation.y = .04; G.add(rug);
  // window: frame with bars in the reveal, behind it a night sky with the moon (the moon is painted where the camera `main` sees it through the upper left pane)
  const basis = op => new THREE.Matrix4().makeBasis(op.u, new V3(0, 1, 0), op.normal).setPosition(op.center.x + op.out.x * op.depth * .55, 0, op.center.z + op.out.z * op.depth * .55);
  { const hw = ow.hw, fs = new THREE.Shape(), ih = new THREE.Path(), fw = .04, parts = []; fs.moveTo(-hw, ow.yb); fs.lineTo(hw, ow.yb); fs.lineTo(hw, ow.ys); fs.absarc(0, ow.ys, hw, 0, PI, false); fs.lineTo(-hw, ow.yb);
    ih.moveTo(-hw + fw, ow.yb + fw); ih.lineTo(hw - fw, ow.yb + fw); ih.lineTo(hw - fw, ow.ys); ih.absarc(0, ow.ys, hw - fw, 0, PI, false); ih.lineTo(-hw + fw, ow.yb + fw); fs.holes.push(ih);
    parts.push(new THREE.ExtrudeGeometry(fs, { depth: .04, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -.02), box(.028, ow.top - ow.yb, .03, 0, (ow.top + ow.yb) / 2, 0, .006));
    for (const y of [ow.yb + .31, ow.yb + .61, ow.ys]) parts.push(box(2 * hw, .028, .03, 0, y, 0, .006));
    const fr = M(merge(parts), m.iron); fr.applyMatrix4(basis(ow)); G.add(fr);
    const pad = .8, dist = .9, Wp = 2 * hw + 2 * pad, Hp = ow.top - ow.yb + 2 * pad, C = CAMS.main[0], wp = [ow.center.x, ow.ys + .08, ow.center.z - .15], xp = ow.center.x + ow.depth + dist, t = (xp - C[0]) / (wp[0] - C[0]), mz = C[2] + t * (wp[2] - C[2]), my = C[1] + t * (wp[1] - C[1]);
    const mu = (mz - (ow.center.z - Wp / 2)) / Wp, mv = (ow.center.y + Hp / 2 - my) / Hp, rnd = util.rng(5520);
    const sky = util.canvasTex(512, 640, (g, cw, ch) => { const gr = g.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, '#1b2b68'); gr.addColorStop(.55, '#33509e'); gr.addColorStop(1, '#5e7cc6'); g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(230,238,255,${.35 + rnd() * .5})`; g.beginPath(); g.arc(rnd() * cw, rnd() * ch * .8, .8 + rnd() * 1.6, 0, 6.3); g.fill(); }
      const mx = mu * cw, myy = mv * ch, hg = g.createRadialGradient(mx, myy, 20, mx, myy, 150); hg.addColorStop(0, 'rgba(190,210,255,.5)'); hg.addColorStop(1, 'rgba(150,180,255,0)'); g.fillStyle = hg; g.fillRect(mx - 150, myy - 150, 300, 300);
      g.fillStyle = '#f4f1de'; g.beginPath(); g.arc(mx, myy, 34, 0, 6.3); g.fill(); g.fillStyle = 'rgba(190,196,214,.5)'; for (const [dx, dy, r] of [[-10, -8, 8], [12, 6, 6], [-4, 14, 5]]) { g.beginPath(); g.arc(mx + dx, myy + dy, r, 0, 6.3); g.fill(); } });
    G.add(windowView(ctx, ow, sky, { gain: 1.1, pad, dist }));
    // visible moon beam from the window across the room (light and shadow come from the 'sun' of the state fort_chamber)
    const wc = ow.center.clone().addScaledVector(ow.normal, .03), q = [[-1, ow.yb + .05], [1, ow.yb + .05], [1, ow.top - .14], [-1, ow.top - .14]].map(([s, y]) => new V3(wc.x, y, wc.z).addScaledVector(ow.u, s * (hw - .05)));
    G.add(beam(ctx, { quad: q, travel: L.STATES.fort_chamber.sun.clone().negate(), len: 3.6, col: [.52, .68, 1.0], k: o.moonBeam ?? .08, soft: .28, fade: .22 }).mesh); }   // weak: a figure stands right in the beam and stronger haze would wash out its drawing
  // door: boards in the reveal, two iron bands and a ring
  { const hw = od.hw + .04, n = 6, pw = 2 * hw / n, wood = [], iron = []; for (let i = 0; i < n; i++) { const u0 = -hw + i * pw, um = Math.min(Math.abs(u0), Math.abs(u0 + pw)), hh = od.ys + Math.sqrt(Math.max(0, hw * hw - um * um)) + .03; wood.push(wd(box(pw - .008, hh, .06, u0 + pw / 2, hh / 2, 0, .008), 'y', K.wood, .9 + .2 * ((i * 7) % 5) / 5)); }
    for (const y of [.42, 1.42]) iron.push(box(2 * hw - .1, .055, .014, 0, y, .034, .005)); iron.push(new THREE.TorusGeometry(.05, .009, 8, 20).translate(-.3, 1.02, .044), box(.05, .09, .012, -.3, 1.07, .034, .004));
    const dr = new THREE.Group(); dr.add(M(merge(wood), m.wood), M(merge(iron), m.iron)); dr.applyMatrix4(new THREE.Matrix4().makeBasis(od.u, new V3(0, 1, 0), od.normal).setPosition(od.center.x + od.out.x * .3, 0, od.center.z + od.out.z * .3)); G.add(dr); }
  // furniture
  const bd = bed(ctx); bd.group.position.set(BED.x, 0, BED.z); G.add(bd.group);
  const ex = BED.x + BED.w / 2;   // east edge of the bed
  const ns = nightstand(ctx, { shadow: candleShadow }); ns.group.position.set(ex + .27, 0, -d / 2 + .28); G.add(ns.group);
  const cs = coatStand(ctx); cs.group.position.set(ex + .72, 0, -d / 2 + .3); cs.group.rotation.y = -1.02; G.add(cs.group);
  const ch = chest(ctx); ch.group.position.set(BED.x, 0, BED.z + BED.len / 2 + .3); G.add(ch.group);
  // diffuse light: blue night (cool above, a little warmer below), spots of the window and the candle
  ctx.envs.fort_chamber = makeEnv(ctx, { top: [.07, .11, .27], mid: [.105, .14, .26], bot: [.14, .13, .145], glints: [{ dir: [1, .25, -.55], col: [.5, .7, 1], k: 1.0 }, { dir: [.5, -.2, -.8], col: [1, .62, .3], k: .9, a: .7 },
    { dir: [-1, .35, .45], col: [.55, .66, .95], k: .55, a: -.25 }] });   // third spot = broad cool light from the south-west (moon glow of the room on surfaces facing the camera)
  const bounce = new THREE.PointLight(new THREE.Color(1, .74, .5), 1.7, 0, 2); bounce.position.set(BED.x + .35, 1.3, BED.z - .2); G.add(bounce);   // bounce of the candle from the sheets and pillows: warm pool on the bed and the letter
  const spots = { sick: { pos: new V3(BED.x + BED.hipX, BED.top, BED.z + BED.hipZ), yaw: .5 }, visitor: { pos: new V3(ex + .42, 0, -1.15), yaw: -1.75 }, door: { pos: new V3(DOORO.c, 0, d / 2 - .6), yaw: PI },
    envelope: { pos: new V3(ex + .1, 1.1, -1.5), yaw: 0 } };
  spots.envelope.pos.y = .98; spots.envelope.yaw = Math.atan2(CAMS.main[0][0] - spots.envelope.pos.x, CAMS.main[0][2] - spots.envelope.pos.z);
  const cn = ns.candle; cn.set(1);
  // the state of this room: shadow map on the room, no sky dome
  const onState = name => { if (name !== 'fort_chamber') return; ctx.setShadowCenter(OR[0], OR[2]); ctx.defaultDome.visible = false; };
  ctx.onState.push(onState); if (ctx.state().replace(/_in$/, '') === 'fort_chamber') onState('fort_chamber');
  for (const s of Object.values(spots)) s.pos.add(G.position);
  return { group: G, origin: OR, spots, cams: Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, camAt(OR, v)])), candle: cn, room: R,
    update(t) { const fl = 1 + .05 * Math.sin(t * 11.3) + .035 * Math.sin(t * 23.7 + 1.3) + .02 * Math.sin(t * 5.1 + .4); cn.set(1, fl); bounce.intensity = 1.7 * fl; } };
}

// demo: 4 views (main, hands, wide, stand) without people; &view=<name> pins one camera
export async function demo(ctx) {
  const S = await build(ctx); ctx.setState('fort_chamber');
  const names = ['main', 'hands', 'wide', 'stand'], pin = ctx.Q.get('view');
  return { dur: names.length, update(t) { const c = S.cams[pin && S.cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))]]; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); S.update(t); } };
}
