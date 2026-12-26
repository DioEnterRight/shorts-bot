// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/dugout.js: a Finnish winter-war log dugout. Everything is modelled in code (three.js r170), real metres. Two places:
//  EXTERIOR  log bunker sunk into a low snow bank in the CAMP clearing of sets/winter_front.js (the door P.dugoutDoor faces east toward the sniper's post): front and side walls
//            of round logs, a log roof under a thick snow cushion, a smoking sheet-metal pipe, a cleared yard and trodden path, ski rack, firewood, lantern by the door, small window,
//            spruces on the bank. It sits on the winter_front terrain (groundH), so it fits the main world when both are built.
//  INTERIOR  a separate closed room with the floor centre at INT (default (1500, 0); 5.4 × 4.2 m, arched log ceiling 1.94–2.30 m), light state `winter_dugout`: the engine's cold
//            "sun" enters ONLY through the four-pane window in the east wall (the room is closed from outside by a shadow shell); the oil lantern on the table and the stove are point
//            lights with decay 2, the sky light is the room's own (ctx.envs.winter_dugout / winter_dugout_in: cold above, warm below), not the sky.
// build(ctx, { backdrop = false, gear, interior }) → { int, ext, kit }   (adds both groups to ctx.scene; the caller toggles them with group.visible)
//  backdrop = true adds the world terrain and forest around the camp (for a dugout film without sets/winter_front.js); gear = false | ['cup', 'skis'] which props of props/winter_gear.js
//  replace the built-in ones (default cup and skis); interior = { x, z } moves the room (then also call ctx.setShadow({ cx: x, cz: z, half: 7 }) for interior shots).
//  ext = { group, update(t), spots: { door, officer, farmer }, cams: { main, front, side }, shadow: { cx, cy, cz, half, dist }, fitShadow(), siteH(x, z), smoke, lantern, backdrop }
//  int = { group, update(t), spots: { officer, farmer, table, rifleHand }, cams: { two, table, stove, wide, window }, view(name) → [pos, target, fov] (+ hides the wall the camera looks through),
//          open(...walls), walls: { N, S, E, W }, setLamp(k), setStove(k), setBeam(k), key: { pos, key, amb } (key light for the puppets = the lantern), lamp, stove, beam }
//  spots.* = { pos: [x, y, z] in world, yaw } (officer 1.86 m by the table, farmer = the sniper 1.55 m); cams.* = [position, target, fov] in world. Call ext.fitShadow() every exterior frame.
//  avoid() → tree-free circles from the dugout toward the low sun (pass them to the world forest: sets/winter_front.js build(ctx, { avoid: avoid() })).
// demo: ?m=sets/dugout. t = 0–3 sheet: interior two-shot, interior overview from the door, exterior main (gold), exterior side · 4–6 light strip (yard, grey, moon) on the exterior ·
//  7 … 16 the original views: 7 interior `two` with stand-in figures 1.86 and 1.55 m · 8 table macro · 9 stove and bunk corner · 10 exterior (day) · 11 exterior (gold) · 12 interior, lamp off
//  (window only) · 13 interior overview from the door · 14 exterior from the front (day) · 15 exterior from the side (gold) · 16 window and beam close-up.
// URL parameters (debug only): dg_gear=0 | all | cup,skis (which props of props/winter_gear.js to use), dg_beam=<beam strength>, dg_env=<sky light multiplier>.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as FRONT from './winter_front.js';
import * as SNOW from '../kit/winter_snow.js';
import * as TREES from '../kit/winter_trees.js';
import { STATES_WINTER, DUGOUT_CENTER } from '../world/states_winter.js';
import { rng, fbm, vnoise, clamp, sst, lerp, canvasTex, heightTex, per } from '../core/util.js';
import { beam as lightBeam, additive } from '../kit/light.js';

const { PI, sin, cos, abs, sqrt, hypot, floor, ceil, round, min, max, atan2, exp, pow } = Math, TAU = PI * 2;
const PAL = { brass: '#a88d55', brassDark: '#77633a', gunSteel: '#32373f', snow: '#e9e7e4', spruce: '#2c4638', bark: '#5b473b' };
export const INT = { ...DUGOUT_CENTER, w: 5.4, d: 4.2, h: 2.15 };   // interior: floor centre, the longer side along X
// world layout used here: the camp, the door anchor, the terrain and forest functions of sets/winter_front.js, the light states of world/states_winter.js
const L = { INT, CAMP: FRONT.CAMP, P: FRONT.P, groundH: FRONT.groundH, forestK: FRONT.forestK, STATES: { dugout: STATES_WINTER.winter_dugout, day: STATES_WINTER.winter_day, gold: STATES_WINTER.winter_gold } };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V3(s, s, s) : V3(...s));
const GEAR_OK = ['cup', 'skis'];   // props from props/winter_gear.js verified in this scene with a test render (the others have their own substitute; add a name only after checking scale and light)

// colors (linear; the post pass raises saturation × 1.48 and the lamp is orange, so the wood in the material is almost grey-brown)
const COL = {
  logIn: lin('#a08a72'), logOut: lin('#8a7764'), plank: lin('#9a876f'), plankDark: lin('#6f6050'), plankLight: lin('#b7a58a'), board: lin('#8d7f6c'),
  moss: lin('#5f6647'), mossDark: lin('#454b36'), dirt: lin('#74655a'), dirtDark: lin('#4a3f37'), dirtLight: lin('#8f7e6b'),
  olive: lin('#74745a'), oliveDark: lin('#57583f'), iron: lin('#30333a'), ironLight: lin('#50545e'), pipe: lin('#5a5d63'), brass: lin(PAL.brass), brassDark: lin(PAL.brassDark),
  wool: lin('#7c7d82'), woolDark: lin('#5d5e64'), linen: lin('#b5aa94'), coat: lin('#5f666c'), coatDark: lin('#474d53'), fur: lin('#77777a'), furDark: lin('#55555a'), leather: lin('#6e523d'),
  enamel: lin('#d8d8d2'), enamelBlue: lin('#3a4c78'), kettle: lin('#5f7692'), paper: lin('#d6c8a2'), hemp: lin('#a8946a'),
  bark: lin('#5c4b40'), split: lin('#c4aa84'), stock: lin('#a5713f'), steel: lin(PAL.gunSteel), tin: lin('#8f959b'), ski: lin('#b8946a'), glassGreen: lin('#3c5a44'),
};

// ── geometry collector: parts by material → one mesh per material ─────────────────────────────────────────────────────
function fixAttrs(g, col) {
  const y = g.index ? g.toNonIndexed() : g, n = y.attributes.position.count;
  if (!y.attributes.normal) y.computeVertexNormals();
  if (!y.attributes.uv) y.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  if (!y.attributes.color) { const c = new Float32Array(n * 3), k = col || [1, 1, 1]; for (let i = 0; i < n; i++) { c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; } y.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
  for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) y.deleteAttribute(k);
  y.clearGroups(); y.morphAttributes = {}; return y;
}
class Bag {
  constructor() { this.m = new Map(); }
  add(mat, g, m4) { const y = fixAttrs(g); if (m4) y.applyMatrix4(m4); let a = this.m.get(mat); if (!a) this.m.set(mat, a = []); a.push(y); return this; }
  build(G, { cast = true, recv = true, name = '' } = {}) { for (const [mat, gs] of this.m) { const me = new THREE.Mesh(mergeGeometries(gs, false), mat); me.castShadow = cast; me.receiveShadow = recv; me.name = name; G.add(me); } this.m.clear(); return G; }
}
// vertex color: base c × a subtle painted variation; fn(x, y, z) may return another color (array) or a multiplier (number)
function paint(g, c, { v = .08, f = 3, seed = 0, fn } = {}) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), o = seed * 17.3;
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let k = 1 + v * 2 * (fbm(x * f + o + z * f * .7, y * f + o * .37 - z * f * .5, 3) - .5), cc = c;
    if (fn) { const r = fn(x, y, z); if (Array.isArray(r)) cc = r; else if (typeof r === 'number') k *= r; }
    a[i * 3] = cc[0] * k; a[i * 3 + 1] = cc[1] * k; a[i * 3 + 2] = cc[2] * k; }
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g;
}
// wood UV: u along the grain (axis ax), v across (by the dominant normal)
function woodUV(g, ax = 0, seed = 0) {
  const p = g.attributes.position, nr = g.attributes.normal, n = p.count, uv = new Float32Array(n * 2), o = [0, 1, 2].filter(k => k !== ax), so = (seed * .618) % 1, q = [0, 0, 0], w = [0, 0, 0];
  for (let i = 0; i < n; i++) { q[0] = p.getX(i); q[1] = p.getY(i); q[2] = p.getZ(i); w[0] = abs(nr.getX(i)); w[1] = abs(nr.getY(i)); w[2] = abs(nr.getZ(i)); uv[i * 2] = q[ax] / .9 + so * 7; uv[i * 2 + 1] = (w[o[0]] > w[o[1]] ? q[o[1]] : q[o[0]]) / .3 + so * 3; }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const rbox = (sx, sy, zParam, r = .006) => new RoundedBoxGeometry(sx, sy, zParam, 2, min(r, sx * .45, sy * .45, zParam * .45));
const cyl = (rt, rb, h, n = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
const lathe = (prof, n = 24) => new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(max(p[0], 1e-5), p[1])), n);
const tube = (pts, r, n = 20, rs = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'centripetal'), n, r, rs, false);
// board / beam with a slightly rounded edge; grain along the longest axis (or o.ax); color c with a random per-piece tint
function plank(sx, sy, zParam, c, seed = 1, o = {}) {
  const ax = o.ax ?? (sx >= sy && sx >= zParam ? 0 : sy >= zParam ? 1 : 2), R = rng(seed * 131 + 7), t = .88 + .24 * R(), g = rbox(sx, sy, zParam, o.r ?? .006); woodUV(g, ax, seed);
  return paint(g, mul(c, t), { v: o.v ?? .1, f: 2.2, seed, fn: o.fn });
}
const solid = (g, c, o) => paint(g.index ? g.toNonIndexed() : g, c, { v: .06, f: 6, ...(o || {}) });   // smooth part (metal, cloth, enamel) with per-vertex color

// round log along the X axis centred at the origin: shell (UV along the grain) + end caps with growth rings
function logParts(len, r0, r1, seed, c, { nr = 12, wob = .05, capA = true, capB = true, endK = 1, bark = 0, face = null, ao = .5 } = {}) {
  const nl = max(1, ceil(len / .45)), pos = [], nrm = [], uv = [], col = [], idx = [], R = rng(seed * 97 + 3), o = R() * 40, tone = .88 + .24 * R(), oval = .05 * (R() - .5), ph = R() * TAU, rep = max(2, round(TAU * (r0 + r1) / 2 / .3));
  const rad = (i, j) => lerp(r0, r1, i / nl) * (1 + wob * (fbm(i * .6 + o, j / nr * 4 + o * .3, 2) - .5) + oval * cos(2 * (j / nr * TAU + ph)));
  for (let i = 0; i <= nl; i++) for (let j = 0; j <= nr; j++) { const a = j / nr * TAU, rr = rad(i, j % nr), x = (i / nl - .5) * len, e = min(i, nl - i) === 0 ? .9 : 1;
    const k = tone * e * (1 + .24 * (fbm(x * 1.1 + o, a * .9 + o, 3) - .5)) * (bark ? 1 - bark * (.2 - .4 * vnoise(x * 6 + o, a * 3)) : 1) * (face === null ? 1 : 1 - ao * (1 - sst(.2, .85, cos(a - face))));
    pos.push(x, rr * cos(a), rr * sin(a)); nrm.push(0, cos(a), sin(a)); uv.push(x / .9 + o, j / nr * rep); col.push(c[0] * k, c[1] * k, c[2] * k); }
  for (let i = 0; i < nl; i++) for (let j = 0; j < nr; j++) { const p = i * (nr + 1) + j, q = p + nr + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const mk = (P, N, U, Cc, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); return g; };
  const side = mk(pos, nrm, uv, col, idx), caps = [];
  for (const [on, s, i] of [[capA, -1, 0], [capB, 1, nl]]) { if (!on) continue; const P = [s * len / 2 + s * .004, 0, 0], N = [s, 0, 0], U = [.5, .5], Cc = [endK * tone, endK * tone, endK * tone], I = [], ro = R() * TAU;
    for (let j = 0; j <= nr; j++) { const a = j / nr * TAU, rr = rad(i, j % nr), kk = endK * tone * (.78 + .1 * vnoise(j * 1.7 + o, 2)); P.push(s * len / 2, rr * cos(a), rr * sin(a)); N.push(s, 0, 0); U.push(.5 + .47 * cos(a + ro), .5 + .47 * sin(a + ro)); Cc.push(kk, kk, kk); }
    for (let j = 1; j <= nr; j++) { if (s > 0) I.push(0, j, j + 1); else I.push(0, j + 1, j); } caps.push(mk(P, N, U, Cc, I)); }
  return { side, caps };
}
const addLog = (bag, MT, m4, len, r0, r1, seed, c, o) => { const lp = logParts(len, r0, r1, seed, c, o); bag.add(MT.wood, lp.side, m4); for (const cg of lp.caps) bag.add(MT.end, cg, m4); };
const logBetween = (a, b, roll = 0) => new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), b.clone().sub(a).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), roll)), V3(1, 1, 1));
// moss in the gap between logs: a lumpy roller along X
function mossStrip(len, seed) {
  const nl = max(2, ceil(len / .07)), nr = 6, pos = [], col = [], idx = [], R = rng(seed * 61 + 9), o = R() * 50;
  for (let i = 0; i <= nl; i++) for (let j = 0; j < nr; j++) { const a = j / nr * TAU, x = (i / nl - .5) * len, rr = .034 * (.55 + .95 * vnoise(x * 9 + o, j * 1.3 + o)), k = .75 + .5 * vnoise(x * 5 + o, 7 + j), c = mix3(COL.moss, COL.mossDark, vnoise(x * 2.3 + o, 3));
    pos.push(x, rr * cos(a) + .012 * (vnoise(x * 4 + o, 1) - .5), rr * sin(a)); col.push(c[0] * k, c[1] * k, c[2] * k); }
  for (let i = 0; i < nl; i++) for (let j = 0; j < nr; j++) { const p = i * nr + j, p1 = i * nr + (j + 1) % nr, q = p + nr, q1 = p1 + nr; idx.push(p, p1, q, p1, q1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// log wall: rows of logs from point A to B (y = 0), `side` = unit direction toward the viewer (moss shows in the gaps on that side); span(y) → [s0, s1] extent of a row, holes = [{ s0, s1, y0, y1 }] cut-outs
function logWall(bag, MT, { A, B, rows, r = .112, pitch = .195, y0 = 0, seed = 1, col, span, holes = [], side, moss = true, caps = [false, false], ext = [0, 0], bark = 0 }) {
  const d = B.clone().sub(A), Lw = d.length(), dir = d.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), dir), R = rng(seed * 53 + 1), mo = sqrt(max(r * r - pitch * pitch / 4, 0)) * .92;
  const sl = side ? side.clone().applyQuaternion(q.clone().invert()) : null, face = sl ? atan2(sl.z, sl.y) : null;
  for (let i = 0; i < rows; i++) { const y = y0 + r + i * pitch; let [s0, s1] = span ? span(y, i) : [-ext[i % 2], Lw + ext[i % 2]]; if (s1 - s0 < .14) continue;
    let segs = [[s0, s1, caps[0], caps[1]]];
    for (const h of holes) { if (y < h.y0 || y > h.y1) continue; segs = segs.flatMap(([a, b, ca, cb]) => { if (b <= h.s0 || a >= h.s1) return [[a, b, ca, cb]]; const out = []; if (h.s0 - a > .1) out.push([a, h.s0, ca, false]); if (b - h.s1 > .1) out.push([h.s1, b, false, cb]); return out; }); }
    for (const [a, b, ca, cb] of segs) { const mid = A.clone().addScaledVector(dir, (a + b) / 2); mid.y = y; const rr = r * (.95 + .1 * R());
      addLog(bag, MT, new THREE.Matrix4().compose(mid, q, V3(1, 1, 1)), b - a, rr * (.97 + .06 * R()), rr * (.97 + .06 * R()), floor(R() * 1e4), col, { capA: ca, capB: cb, bark, face });
      if (moss && side && i < rows - 1) { const mm = mid.clone().addScaledVector(side, mo); mm.y = y + pitch / 2; bag.add(MT.flat, mossStrip(b - a - .02, floor(R() * 1e4)), new THREE.Matrix4().compose(mm, q, V3(1, 1, 1))); } }
  }
}

// ── textures and materials (one set per stage) ──────────────────────────────────────────────────────────────────────────
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function frostTex(seed, c0, c1, c2) {   // four frosted panes: darker centre (c0), light rim (c2), ice ferns from the corners
  return canvasTex(512, 512, (g, w, h) => { const R = rng(seed);
    const fern = (x, y, a, len, wd, d) => { const x2 = x + cos(a) * len, y2 = y + sin(a) * len; g.strokeStyle = `rgba(250,252,255,${.30 + .12 * d})`; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + sin(a) * len * .14, (y + y2) / 2 - cos(a) * len * .14, x2, y2); g.stroke();
      if (d > 0) { const n = 4 + floor(R() * 3); for (let i = 1; i <= n; i++) { const f = i / (n + 1), s = i % 2 ? 1 : -1; fern(lerp(x, x2, f), lerp(y, y2, f), a + s * (.5 + R() * .4), len * (.55 - .32 * f) * (.8 + R() * .4), wd * .72, d - 1); } } };
    for (let py = 0; py < 2; py++) for (let px = 0; px < 2; px++) { const x0 = px * w / 2, y0 = py * h / 2, pw = w / 2, ph = h / 2; g.save(); g.beginPath(); g.rect(x0, y0, pw, ph); g.clip();
      const gr = g.createRadialGradient(x0 + pw * (.42 + .16 * R()), y0 + ph * (.38 + .16 * R()), 6, x0 + pw * .5, y0 + ph * .5, pw * .78); gr.addColorStop(0, c0); gr.addColorStop(.5, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(x0, y0, pw, ph);
      for (let k = 0; k < 16; k++) { const sd = floor(R() * 4), u = R(), low = R() < .65; let x = x0 + u * pw, y = y0 + (low ? ph : 0), a = low ? -PI / 2 : PI / 2; if (sd === 1) { x = x0; y = y0 + (.4 + .6 * u) * ph; a = -.5; } if (sd === 2) { x = x0 + pw; y = y0 + (.4 + .6 * u) * ph; a = PI + .5; }
        fern(x, y, a + (R() - .5) * .9, pw * (.22 + .3 * R()), 2.6, 2); }
      const hz = g.createLinearGradient(0, y0 + ph * .55, 0, y0 + ph); hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(1, 'rgba(255,255,255,.5)'); g.fillStyle = hz; g.fillRect(x0, y0, pw, ph); g.restore(); } });
}
const KITS = new WeakMap();
function kit(ctx) {
  let K = KITS.get(ctx); if (K) return K;
  const gfn = per((x, y) => .62 * fbm(x * 1.1, y * 13, 4) + .38 * fbm(x * 3 + 5, y * 34 + 2, 2), 4), grain = heightTex(256, gfn, 1.5);
  const mapOf = (fn, lo) => { const n = 256, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = round(255 * (lo + (1 - lo) * clamp(fn(x / n, y / n) * 1.5 - .25))); d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };   // fine grain drawing: grey lo…1 (heightTex gives .59…1 and darkens the wood)
  const grit = heightTex(256, per((x, y) => .7 * fbm(x * 5, y * 5, 4) + .3 * fbm(x * 21 + 3, y * 21, 2), 5), 2.2);
  const weave = heightTex(128, per((x, y) => .5 + .22 * sin(x * TAU * 5) * sin(y * TAU * 5) + .6 * (fbm(x * 7, y * 7, 2) - .5), 4), 1.2);
  const rings = canvasTex(256, 256, (g, w, h) => { const R = rng(5), cx = w * .5 + 7, cy = h * .5 - 5; g.fillStyle = '#d6c4a2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 27; i++) { g.strokeStyle = `rgba(${118 + R() * 30 | 0},${88 + R() * 24 | 0},${58 + R() * 20 | 0},${.22 + R() * .36})`; g.lineWidth = 1 + R() * 2.4; g.beginPath(); g.ellipse(cx, cy, 4 + i * 4.9 + R() * 2, 4 + i * 4.7 + R() * 2, R() * .3, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(72,48,28,.5)'; g.lineWidth = 2; for (const a of [.5, 2.7, 4.4]) { g.beginPath(); g.moveTo(cx + cos(a) * 7, cy + sin(a) * 7); g.lineTo(cx + cos(a + .06) * (64 + R() * 46), cy + sin(a + .06) * (64 + R() * 46)); g.stroke(); }
    g.fillStyle = 'rgba(96,66,40,.55)'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill(); });
  const blob = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.5)'); gr.addColorStop(.75, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const glow = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.25, 'rgba(255,170,90,.55)'); gr.addColorStop(.6, 'rgba(255,130,50,.16)'); gr.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const fire = canvasTex(128, 96, (g, w, h) => { g.fillStyle = '#120c0a'; g.fillRect(0, 0, w, h); const R = rng(9);
    for (let i = 0; i < 4; i++) { const x = 14 + i * 27, gr = g.createLinearGradient(0, 8, 0, h - 8); gr.addColorStop(0, '#ff8a2a'); gr.addColorStop(.55, '#ffb648'); gr.addColorStop(1, '#fff0b8'); g.fillStyle = gr; g.beginPath(); g.roundRect(x, 9, 18, h - 18, 6); g.fill();
      g.fillStyle = 'rgba(160,40,8,.55)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + 9 + (R() - .5) * 8, 14 + R() * 40, 5 + R() * 4, 9 + R() * 10, 0, 0, 7); g.fill(); } } });
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, ...o });
  K = { tex: { grain, grit, weave, rings, blob, glow, fire },
    wood: std({ map: mapOf(gfn, .8), normalMap: grain.normalMap, normalScale: new THREE.Vector2(.4, .4), roughness: .84 }),
    end: std({ map: rings, roughness: .88 }),
    flat: std({ roughness: .93 }),
    cloth: std({ roughness: 1, side: THREE.DoubleSide, normalMap: weave.normalMap, normalScale: new THREE.Vector2(.35, .35) }),
    iron: std({ roughness: .6, metalness: .55 }), brass: std({ roughness: .42, metalness: .8 }), enamel: std({ roughness: .42 }),
    dirt: std({ roughness: .97, normalMap: grit.normalMap, normalScale: new THREE.Vector2(.9, .9) }),
    glass: std({ roughness: .22, metalness: 0 }),
    ice: new THREE.MeshStandardMaterial({ color: '#cfe2f2', roughness: .2, metalness: 0, emissive: new THREE.Color('#31465e'), emissiveIntensity: .35 }),
    dark: new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .010, .009) }),
    frost: new THREE.MeshBasicMaterial({ map: frostTex(77, '#6a97cf', '#a2c3e8', '#f3f8ff'), color: new THREE.Color(2.6, 2.6, 2.6) }),
    frostWarm: new THREE.MeshBasicMaterial({ map: frostTex(78, '#e79a44', '#f3bd72', '#fff1d6'), color: new THREE.Color(1.5, 1.5, 1.5) }),
    fire: new THREE.MeshBasicMaterial({ map: fire, color: new THREE.Color(3.4, 3.0, 2.6) }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.2, 2.6) }),
  };
  KITS.set(ctx, K); return K;
}
const haloSprite = (MT, size, a = .4, col = [1, .62, .30]) => { const s = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: MT.tex.glow, color: new THREE.Color(...col), opacity: a, depthTest: true }))); s.scale.setScalar(size); s.renderOrder = 5; return s; };
// interior ambient light instead of the sky: ceiling → walls → floor gradient + soft blobs (window, lamp)
function makeEnv(ctx, { top, mid, bot, glints = [] }) {
  const f = v => v.map(x => x.toFixed(4)).join(', '), es = new THREE.Scene();
  const gl = glints.map(g => { const dv = V3(...g.dir).normalize(); return `c += vec3(${f(g.col)}) * ${(g.k ?? 1).toFixed(3)} * smoothstep(${(g.a ?? .8).toFixed(3)}, .985, dot(d, vec3(${f([dv.x, dv.y, dv.z])})));`; }).join('\n');
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 top = vec3(${f(top)}), mid = vec3(${f(mid)}), bot = vec3(${f(bot)});
      vec3 c = d.y > 0. ? mix(mid, top, smoothstep(0., .85, d.y)) : mix(mid, bot, smoothstep(0., -.8, d.y));
      ${gl}
      gl_FragColor = vec4(c, 1.); }` })));
  return ctx.pmrem.fromScene(es, 0, .1, 100).texture;
}
// puffs of steam / smoke: soft camera-facing cards, position, size and opacity are a pure function of time
function puffs(ctx, MT, { n = 8, life = 3, rise = .3, size0 = .03, size1 = .12, wind = [0, 0], wob = .02, opacity = .25, color = [.8, .8, .82], seed = 1, order = 6 } = {}) {
  const G = new THREE.Group(), R = rng(seed * 71 + 3), S = []; G.name = 'puffs';
  for (let i = 0; i < n; i++) { const m = ctx.keepAlpha(new THREE.SpriteMaterial({ map: MT.tex.blob, color: new THREE.Color(...color), opacity: 0, depthWrite: false })), s = new THREE.Sprite(m); s.renderOrder = order; G.add(s); S.push({ s, o: (i + R() * .6) / n, a: R() * TAU, k: .7 + .6 * R(), rot: R() * TAU }); }
  return { group: G, sprites: S, setColor(c) { for (const p of S) p.s.material.color.setRGB(c[0], c[1], c[2]); },
    update(t, gain = 1) { for (const p of S) { const u = ((t / life + p.o) % 1 + 1) % 1, e = pow(u, .8), wv = wob * (1 + 4 * u);
      p.s.position.set(wind[0] * e * e + wv * sin(t * .9 + p.a + u * 5), rise * e, wind[1] * e * e + wv * cos(t * .7 + p.a * 1.7 + u * 4)); p.s.scale.setScalar(lerp(size0, size1, e) * p.k); p.s.material.rotation = p.rot + u * .8;
      p.s.material.opacity = opacity * gain * sst(0, .12, u) * pow(1 - u, 1.3); } } };
}

// ── props ────────────────────────────────────────────────────────────────────────────────────────────────────────────
// window: origin = centre of the opening at the viewer-side wall face, +X = into the wall depth (outward). Frame, trim, sill, mullion cross, glowing frosted glass.
function windowAsm(MT, { w, h, depth = .17, glass, seed = 1 }) {
  const G = new THREE.Group(), bag = new Bag(), c = COL.plank, cd = COL.plankDark; G.name = 'window';
  for (const s of [-1, 1]) { bag.add(MT.wood, plank(depth + .02, .04, w + .08, c, seed + s + 2), M4(depth / 2 - .01, s * (h / 2 + .02), 0)); bag.add(MT.wood, plank(depth + .02, h, .04, c, seed + s + 5), M4(depth / 2 - .01, 0, s * (w / 2 + .02)));
    bag.add(MT.wood, plank(.02, .065, w + .21, cd, seed + s + 8), M4(-.011, s * (h / 2 + .052), 0)); bag.add(MT.wood, plank(.02, h + .04, .065, cd, seed + s + 11), M4(-.011, 0, s * (w / 2 + .052)));
    bag.add(MT.wood, plank(.03, .034, w, cd, seed + s + 14), M4(depth - .06, s * (h / 2 - .017), 0)); bag.add(MT.wood, plank(.03, h, .034, cd, seed + s + 17), M4(depth - .06, 0, s * (w / 2 - .017))); }
  bag.add(MT.wood, plank(.11, .03, w + .26, c, seed + 21), M4(-.04, -h / 2 - .1, 0));
  bag.add(MT.wood, plank(.03, h, .032, cd, seed + 22), M4(depth - .06, 0, 0)); bag.add(MT.wood, plank(.03, .032, w, cd, seed + 23), M4(depth - .06, 0, 0));
  bag.build(G);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); gm.rotation.y = -PI / 2; gm.position.x = depth - .05; gm.name = 'glass'; G.add(gm);
  return { group: G, glass: gm, depth };
}
// plank door in a frame: origin = centre of the threshold at the viewer-side wall face, +X = into the wall depth
function doorAsm(MT, { w = .82, h = 1.6, seed = 1, snowy = false }) {
  const G = new THREE.Group(), bag = new Bag(), n = 5, pw = w / n; G.name = 'door';
  for (const s of [-1, 1]) bag.add(MT.wood, plank(.16, h + .06, .09, COL.plankDark, seed + s + 2), M4(.05, h / 2 + .03, s * (w / 2 + .045)));
  bag.add(MT.wood, plank(.17, .1, w + .3, COL.plankDark, seed + 5), M4(.05, h + .08, 0)); bag.add(MT.wood, plank(.2, .05, w + .2, COL.plankDark, seed + 6), M4(.04, .02, 0));
  for (let i = 0; i < n; i++) bag.add(MT.wood, plank(.034, h - .05, pw - .006, COL.plank, seed + 10 + i, { v: .14 }), M4(.075, h / 2 + .02 + .004 * sin(i * 2.1), (i - (n - 1) / 2) * pw));
  for (const y of [.3, h - .3]) bag.add(MT.wood, plank(.024, .1, w - .05, COL.plankDark, seed + y * 10), M4(.047, y, 0));
  { const dy = h - .6 - .1, dz = w - .16, len = hypot(dy, dz); bag.add(MT.wood, plank(.024, .085, len, COL.plankDark, seed + 31, { ax: 2 }), M4(.047, h / 2, 0, -atan2(dy, dz), 0, 0)); }
  for (const y of [.3, h - .3]) { bag.add(MT.iron, solid(rbox(.008, .034, .3, .003), COL.iron), M4(.033, y, -w / 2 + .15)); bag.add(MT.iron, solid(cyl(.014, .014, .07, 8), COL.iron), M4(.03, y, -w / 2 - .005)); }
  bag.add(MT.wood, plank(.03, .2, .04, COL.plankLight, seed + 40), M4(.02, h * .54, w / 2 - .11)); bag.add(MT.iron, solid(new THREE.TorusGeometry(.03, .005, 6, 16), COL.ironLight), M4(.03, h * .46, w / 2 - .11, 0, PI / 2, 0));
  bag.build(G); return { group: G };
}
// kerosene storm lantern: brass tank, glass, wire cage and handle, flame, glow and point light (decay 2). Stands at y = 0, height 0.36 m.
function lantern(ctx, MT, { I = 2, shadow = false, lit = true } = {}) {
  const G = new THREE.Group(), bag = new Bag(), bagW = new Bag(); G.name = 'lantern';
  bag.add(MT.brass, solid(lathe([[0, 0], [.072, 0], [.078, .012], [.078, .046], [.062, .064], [.034, .074], [.03, .092], [.036, .104], [0, .104]], 28), COL.brass, { v: .1 }));
  bag.add(MT.brass, solid(lathe([[.034, .245], [.046, .256], [.046, .272], [.036, .292], [.022, .304], [.016, .318], [0, .32]], 24), COL.brassDark, { v: .1 }));
  for (const s of [-1, 1]) bagW.add(MT.brass, solid(tube([[s * .07, .05, 0], [s * .088, .11, 0], [s * .088, .23, 0], [s * .05, .29, 0]], .0045, 14, 6), COL.brassDark));
  for (const y of [.135, .2]) bagW.add(MT.brass, solid(new THREE.TorusGeometry(.064, .003, 5, 24), COL.brassDark), M4(0, y, 0, PI / 2));
  bagW.add(MT.brass, solid(new THREE.TorusGeometry(.088, .0035, 5, 22, PI), COL.brassDark), M4(0, .285, 0, .5, 0, 0));
  bagW.add(MT.brass, solid(cyl(.012, .012, .03, 8), COL.brass), M4(.058, .085, .03, 0, 0, PI / 2));
  bag.build(G, { cast: true }); bagW.build(G, { cast: false });
  const glass = new THREE.Mesh(lathe([[.03, .104], [.05, .128], [.059, .17], [.054, .212], [.036, .245]], 24), lit ? new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.5, .85) }) : new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: .25 })); G.add(glass);
  if (!lit) return { group: G, light: null, flame: null, set() { } };
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8).scale(1, 2.0, 1), MT.flame); flame.position.y = .15; G.add(flame);
  const hl = haloSprite(MT, .8, .36); hl.position.y = .17; G.add(hl);
  const light = new THREE.PointLight(new THREE.Color(1, .64, .32), I, 0, 2); light.position.y = .17; G.add(light);
  if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .03; light.shadow.camera.near = .03; light.shadow.camera.far = 9; light.shadow.radius = 5; }
  const c0 = glass.material.color.clone();
  return { group: G, light, flame, set(k, fl = 1) { light.intensity = I * k * fl; glass.material.color.copy(c0).multiplyScalar(.12 + .88 * min(k, 1.2) * fl); hl.material.opacity = .36 * min(k, 1.3) * fl; flame.visible = k > .02; flame.scale.set(1, .9 + .2 * fl, 1); } };
}
// enamel mug (substitute for props/winter_gear.js cup): origin on the table top, steam = liquid level height
function mug(MT) {
  const G = new THREE.Group(), bag = new Bag(), r = .043, h = .086; G.name = 'mug';
  bag.add(MT.enamel, solid(lathe([[0, 0], [.038, 0], [.041, .004], [r, h - .004], [r + .002, h], [r - .002, h - .001], [.037, .01], [0, .009]], 28), COL.enamel, { v: .05, fn: (x, y) => y > h - .006 ? COL.enamelBlue : (y < .006 ? mix3(COL.enamel, COL.iron, .5) : 1) }));
  bag.add(MT.enamel, solid(tube([[r - .003, h - .016, 0], [r + .022, h - .016, 0], [r + .03, h - .04, 0], [r + .018, .02, 0], [r - .003, .022, 0]], .0055, 16, 6), COL.enamel));
  bag.add(MT.flat, solid(new THREE.CircleGeometry(r - .003, 24), [.05, .03, .02]), M4(0, h * .8, 0, -PI / 2));
  bag.build(G); return { group: G, steamY: h * .8 };
}
// ammunition crate: origin at the centre of the bottom, long axis X
function crate(bag, MT, m4, sx, sy, zParam, seed, label) {
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => m4.clone().multiply(M4(x, y, z, rx, ry, rz)), c = COL.olive, cd = COL.oliveDark, R = rng(seed * 19 + 3), wear = (x, y, z) => 1 - .25 * sst(.35, .7, fbm(x * 9 + seed, y * 9 + z * 7, 2));
  bag.add(MT.wood, plank(sx - .03, sy - .012, zParam - .03, c, seed, { v: .12, r: .004, fn: wear }), at(0, sy / 2, 0));
  bag.add(MT.flat, solid(rbox(sx - .026, .006, zParam - .026, .002), mul(cd, .45)), at(0, sy * .8, 0));
  for (const s of [-1, 1]) { for (const x of [-sx / 2 + .045, 0, sx / 2 - .045]) bag.add(MT.wood, plank(.07, sy, .02, cd, seed + x * 7 + s, { ax: 1, fn: wear }), at(x, sy / 2, s * (zParam / 2 - .008)));
    for (const y of [.03, sy - .03]) bag.add(MT.wood, plank(sx, .05, .02, cd, seed + y * 31 + s, { fn: wear }), at(0, y, s * (zParam / 2 - .006)));
    for (const z of [-zParam / 2 + .04, zParam / 2 - .04]) bag.add(MT.wood, plank(.02, sy, .065, cd, seed + z * 13 + s, { ax: 1, fn: wear }), at(s * (sx / 2 - .008), sy / 2, z));
    bag.add(MT.flat, solid(tube([[s * (sx / 2 + .004), sy * .62, -.09], [s * (sx / 2 + .04), sy * .45, -.05], [s * (sx / 2 + .045), sy * .4, 0], [s * (sx / 2 + .04), sy * .45, .05], [s * (sx / 2 + .004), sy * .62, .09]], .009, 14, 6), COL.hemp, { v: .2, f: 40 }), m4);
    for (const x of [-sx * .3, sx * .3]) bag.add(MT.iron, solid(rbox(.04, .06, .006, .002), COL.iron), at(x, sy * .8, s * (zParam / 2 + .004))); }
  for (const sxn of [-1, 1]) for (const zNormLocal of [-1, 1]) for (const y of [.03, sy - .03]) bag.add(MT.iron, solid(rbox(.055, .05, .055, .004), COL.iron, { v: .12 }), at(sxn * (sx / 2 - .02), y, zNormLocal * (zParam / 2 - .02)));
  if (label) { const lp = new THREE.Mesh(new THREE.PlaneGeometry(.34, .11), label); lp.geometry.applyMatrix4(at(-.1 + .1 * R(), sy * .42, zParam / 2 + .0045)); return lp; }
  return null;
}
// sheet-metal stove with a pipe up to the ceiling: door (glow) faces −X; origin on the ground at the centre
function stove(ctx, MT, { pipeTop = 2.2, I = 1.3 } = {}) {
  const G = new THREE.Group(), bag = new Bag(), bw = .4, bd = .46, bh = .44, leg = .13, y0 = leg + bh / 2, ci = COL.iron; G.name = 'stove';
  const worn = (x, y, z) => 1 + .5 * sst(.55, .8, fbm(x * 7 + 2, y * 7 + z * 5, 3));
  bag.add(MT.iron, solid(rbox(bw, bh, bd, .02), ci, { v: .14, fn: worn }), M4(0, y0, 0)); bag.add(MT.iron, solid(rbox(bw + .04, .022, bd + .04, .008), COL.ironLight, { v: .14 }), M4(0, leg + bh + .008, 0));
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) bag.add(MT.iron, solid(cyl(.016, .011, leg + .02, 8), ci), M4(sx * (bw / 2 - .04), leg / 2, zParam * (bd / 2 - .04), 0, 0, sx * .12));
  bag.add(MT.iron, solid(cyl(.085, .085, .012, 20), ci), M4(.02, leg + bh + .024, .07)); bag.add(MT.iron, solid(new THREE.TorusGeometry(.016, .004, 5, 12), COL.ironLight), M4(.02, leg + bh + .036, .07, PI / 2));
  bag.add(MT.iron, solid(rbox(.014, .2, .25, .006), COL.ironLight, { v: .12 }), M4(-bw / 2 - .006, y0 + .05, 0)); bag.add(MT.iron, solid(rbox(.012, .07, .16, .005), COL.ironLight), M4(-bw / 2 - .006, leg + .06, 0));
  bag.add(MT.iron, solid(new THREE.SphereGeometry(.013, 8, 6), COL.ironLight), M4(-bw / 2 - .02, leg + .06, 0)); for (const y of [y0 + .11, y0 - .02]) bag.add(MT.iron, solid(cyl(.008, .008, .05, 6), ci), M4(-bw / 2 - .008, y, .135));
  bag.add(MT.iron, solid(rbox(.02, .014, .09, .004), COL.ironLight), M4(-bw / 2 - .018, y0 + .05, -.135));
  // pipe: from the top backward and up to the ceiling, clamps, collar at the ceiling
  const px = .09, pz = -.11, yT = leg + bh; bag.add(MT.iron, solid(cyl(.056, .06, pipeTop - yT + .12, 16, true), COL.pipe, { v: .16, f: 2, fn: (x, y, z) => 1 - .3 * sst(.3, 1.2, y) }), M4(px, (pipeTop + yT + .12) / 2, pz));
  for (let y = yT + .32; y < pipeTop - .1; y += .46) bag.add(MT.iron, solid(cyl(.061, .061, .03, 16, true), COL.ironLight), M4(px, y, pz)); bag.add(MT.iron, solid(cyl(.072, .066, .05, 16), ci), M4(px, yT + .03, pz));
  bag.add(MT.iron, solid(rbox(.3, .012, .3, .004), COL.ironLight, { v: .15 }), M4(px, pipeTop - .012, pz, 0, .2, 0));
  // kettle on the hotplate
  bag.add(MT.enamel, solid(lathe([[0, 0], [.07, 0], [.082, .02], [.082, .1], [.062, .135], [.03, .145], [.026, .16], [0, .165]], 22), COL.kettle, { v: .1 }), M4(-.04, leg + bh + .02, -.1));
  bag.add(MT.enamel, solid(tube([[-.115, leg + bh + .07, -.1], [-.15, leg + bh + .1, -.1], [-.17, leg + bh + .15, -.1]], .011, 8, 6), COL.kettle), M4()); bag.add(MT.iron, solid(new THREE.TorusGeometry(.06, .0045, 5, 16, PI), ci), M4(-.04, leg + bh + .15, -.1));
  bag.build(G);
  const glowM = MT.fire.clone(), gp = new THREE.Mesh(new THREE.PlaneGeometry(.2, .15), glowM); gp.rotation.y = -PI / 2; gp.position.set(-bw / 2 - .0135, y0 + .05, 0); G.add(gp);
  const hl = haloSprite(MT, .7, .3, [1, .5, .2]); hl.position.set(-bw / 2 - .04, y0 + .05, 0); G.add(hl);
  const light = new THREE.PointLight(new THREE.Color(1, .46, .17), I, 0, 2); light.position.set(-bw / 2 - .16, y0 + .03, 0); G.add(light);
  const c0 = glowM.color.clone();
  return { group: G, light, set(k, fl = 1) { light.intensity = I * k * fl; glowM.color.copy(c0).multiplyScalar(.06 + .94 * k * fl); hl.material.opacity = .3 * k * fl; } };
}
// blanket: surface over the mattress (x along, z across) with an overhang over the front edge; origin = centre of the mattress top
function blanket(len, wid, drop, seed, c = COL.wool) {
  const nu = 44, nv = 28, pos = [], col = [], uv = [], idx = [], R = rng(seed * 43 + 1), o = R() * 30, tot = wid + drop;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, x = (u - .5) * len, hem = 1 + .22 * (fbm(x * 1.6 + o, 2, 2) - .5), s = v * tot * (v > .7 ? lerp(1, hem, (v - .7) / .3) : 1), q = max(0, s - wid);
    const z = -wid / 2 + min(s, wid) + .035 * (1 - exp(-q / .035)) + .028 * sin(x * 8.5 + o + 2 * q) * sst(0, .18, q), y = .012 + .02 * (fbm(x * 3 + o, s * 4 + o, 3) - .5) * (1 - sst(0, .1, q)) - q + .035 * (1 - exp(-q / .035)) + .016 * sin(x * 2.1 + o) * sst(.0, .3, s / wid);
    const stripe = (abs(u - .9) < .012 || abs(u - .86) < .012) ? .62 : 1, k = stripe * (.9 + .2 * fbm(x * 2 + o, s * 2, 2)) * (1 - .25 * sst(0, .2, q) * (.5 + .5 * sin(x * 8.5 + o + 2 * q + 1.2)));
    pos.push(x, y, z); col.push(c[0] * k, c[1] * k, c[2] * k); uv.push(x * 3, s * 3); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, cc = a + nu + 1, dd = cc + 1; idx.push(a, cc, b, b, cc, dd); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// plank bunk with a straw mattress, grey wool blanket, pillow and a folded blanket: long axis X, head end (blanket overhang) at +Z, origin on the ground at the centre
function bunk(MT, { len = 1.95, wid = .8, seed = 3 } = {}) {
  const G = new THREE.Group(), bag = new Bag(), top = .44; G.name = 'bunk';
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) bag.add(MT.wood, plank(.075, top + (zParam < 0 ? .22 : .04), .075, COL.plankDark, seed + sx * 2 + zParam, { ax: 1 }), M4(sx * (len / 2 - .04), (top + (zParam < 0 ? .22 : .04)) / 2, zParam * (wid / 2 - .04)));
  for (const zParam of [-1, 1]) bag.add(MT.wood, plank(len, .11, .03, COL.plank, seed + 9 + zParam), M4(0, top - .05, zParam * (wid / 2 - .012)));
  for (const sx of [-1, 1]) bag.add(MT.wood, plank(.03, .11, wid - .05, COL.plank, seed + 12 + sx), M4(sx * (len / 2 - .012), top - .05, 0));
  for (let i = 0; i < 6; i++) bag.add(MT.wood, plank(len - .06, .022, (wid - .08) / 6 - .008, COL.plankLight, seed + 20 + i), M4(0, top + .005, (i - 2.5) * (wid - .08) / 6));
  bag.add(MT.wood, plank(len - .1, .09, .028, COL.plank, seed + 30), M4(0, top + .15, -wid / 2 + .03));
  const mt = rbox(len - .1, .11, wid - .1, .05); paint(mt, COL.linen, { v: .1, f: 4, seed }); mt.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(mt.attributes.position.count * 2).map((_, i) => (i % 2 ? mt.attributes.position.getZ(i >> 1) : mt.attributes.position.getX(i >> 1)) * 4), 2)); bag.add(MT.cloth, mt, M4(0, top + .07, 0));
  bag.add(MT.cloth, blanket(len - .52, wid - .1, .3, seed), M4(.2, top + .128, 0));
  const pl = rbox(.46, .12, .34, .055); paint(pl, mul(COL.linen, 1.08), { v: .08, f: 5, seed: seed + 2, fn: (x, y, z) => 1 - .12 * sst(.12, 0, hypot(x, z)) }); bag.add(MT.cloth, pl, M4(-len / 2 + .31, top + .17, -.02, 0, .08, .05));
  for (let i = 0; i < 3; i++) { const fb = rbox(.4, .032, .3, .014); paint(fb, i === 1 ? COL.woolDark : COL.wool, { v: .1, seed: seed + 5 + i }); bag.add(MT.cloth, fb, M4(len / 2 - .3, top + .15 + i * .031, .1, 0, -.06 + i * .03, 0)); }
  bag.build(G); return { group: G, top };
}
// M/28-30 rifle (simplified, for the rack): X axis from the butt (0) to the muzzle (1.19), top +Y, bolt on +Z
function rifleParts(bag, MT, m4, seed = 1) {
  const sh = new THREE.Shape(), T = [[0, .058], [.03, .062], [.28, .036], [.345, .024], [.40, .03], [.46, .034], [1.02, .03]], Bt = [[1.02, .0], [.62, -.012], [.50, -.022], [.47, -.05], [.41, -.05], [.40, -.022], [.36, -.016], [.33, -.022], [.29, -.05], [.05, -.076], [0, -.07]];
  sh.moveTo(T[0][0], T[0][1]); for (const p of T.slice(1)) sh.lineTo(p[0], p[1]); for (const p of Bt) sh.lineTo(p[0], p[1]); sh.closePath();
  const st = new THREE.ExtrudeGeometry(sh, { depth: .034, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, steps: 1, curveSegments: 4 }); st.translate(0, 0, -.017); woodUV(st, 0, seed);
  paint(st, COL.stock, { v: .14, f: 3, seed, fn: (x, y) => x < .012 ? COL.steel : 1 }); bag.add(MT.wood, st, m4);
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => m4.clone().multiply(M4(x, y, z, rx, ry, rz)), cs = COL.steel;
  bag.add(MT.iron, solid(cyl(.0085, .0095, .78, 10), cs), at(.80, .046, 0, 0, 0, PI / 2)); bag.add(MT.iron, solid(cyl(.016, .016, .17, 12), cs), at(.47, .046, 0, 0, 0, PI / 2));
  bag.add(MT.iron, solid(cyl(.0055, .0055, .055, 6), cs), at(.455, .05, .04, PI / 2)); bag.add(MT.iron, solid(new THREE.SphereGeometry(.012, 8, 6), cs), at(.455, .05, .07));
  bag.add(MT.iron, solid(rbox(.06, .014, .022, .003), cs), at(.61, .058, 0)); for (const x of [.8, 1.0]) bag.add(MT.iron, solid(rbox(.022, .05, .05, .006), cs), at(x, .026, 0));
  bag.add(MT.iron, solid(rbox(.03, .042, .046, .006), cs), at(1.03, .022, 0)); bag.add(MT.iron, solid(rbox(.014, .022, .006, .002), cs), at(1.165, .064, 0)); for (const s of [-1, 1]) bag.add(MT.iron, solid(rbox(.02, .026, .004, .0015), cs), at(1.165, .062, s * .012));
  bag.add(MT.iron, solid(new THREE.TorusGeometry(.024, .004, 5, 12, PI), cs), at(.385, -.022, 0, PI, 0, 0));
  bag.add(MT.flat, solid(tube([[.13, -.07, .02], [.4, -.105, .022], [.66, -.075, .022], [.8, -.006, .022]], .009, 18, 5), COL.leather, { v: .15 }), m4);
}
// coat on a peg: closed surface (collar at the top, hem at the bottom), origin = hanging point, hangs down, face on +Z
function coat(seed = 1) {
  const nu = 30, nv = 18, pos = [], col = [], idx = [], R = rng(seed * 29 + 5), o = R() * 20, H = .98;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const v = j / nv, a = i / nu * TAU, y = -v * H, wd = lerp(.08, .2, sst(0, .12, v)) + .1 * sst(.1, 1, v), dp = lerp(.04, .075, sst(0, .2, v)) + .035 * v;
    const fold = 1 + (.05 + .16 * v) * sin(a * 5 + o + v * 2.2) * sst(.12, .5, v), x = wd * cos(a) * fold, z = dp * sin(a) * fold + .012 * v * sin(o), k = (.86 + .28 * fbm(a * 1.5 + o, v * 4, 2)) * (1 - .3 * sst(.1, .5, v) * (.5 - .5 * sin(a * 5 + o + v * 2.2))), c = sin(a) > .92 && v > .08 ? COL.coatDark : COL.coat;
    pos.push(x, y, z); col.push(c[0] * k, c[1] * k, c[2] * k); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// split logs stacked into a pile: width w (X), height h, log length d (Z); origin on the ground at the centre
function woodStack(bag, MT, m4, { w = .7, h = .45, d = .4, seed = 1 } = {}) {
  const R = rng(seed * 37 + 11); let y = 0, row = 0;
  while (y < h - .04) { const rr = .05 + .02 * R(); let x = -w / 2 + rr * (.6 + .8 * R()) + (row % 2) * .03;
    while (x < w / 2 - rr * .5) { const r1 = rr * (.8 + .4 * R()), len = d * (.9 + .2 * R()), bk = R() < .55; addLog(bag, MT, m4.clone().multiply(M4(x, y + r1 * .92, (R() - .5) * .04, R() * TAU, PI / 2 + (R() - .5) * .08, 0)), len, r1, r1 * (.9 + .2 * R()), floor(R() * 1e4), bk ? COL.bark : COL.split, { nr: 6, wob: .5, endK: 1.05, bark: bk ? 1 : 0 }); x += r1 * (1.75 + .3 * R()); }
    y += rr * 1.72; row++; }
}

// ── INTERIOR ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const IN = { r: .112, pitch: .195, win: { z: -.45, y0: 1.13, y1: 1.67, w: .64, depth: .17 }, door: { z: .95, w: .82, h: 1.62 },
  table: { x: 2.08, z: -.48, len: 1.12, wid: .56, top: .66 }, stove: { x: 2.22, z: -1.64 }, bunk: { x: -.15, len: 1.95, wid: .8 }, rack: { z: .93 }, stand: .07 };
const ceilY = z => 2.30 - .36 * (z / (L.INT.d / 2)) ** 2;   // underside of the ceiling logs at place z (arch: 2.30 m at the centre, 1.94 m at the walls; diameter ≈ L.INT.h)
function buildInterior(ctx, MT, GEAR) {
  const G = new THREE.Group(), hw = L.INT.w / 2, hd = L.INT.d / 2, { r, pitch } = IN, off = r * .86, SUN = L.STATES.dugout.sun, walls = {}, bagF = new Bag(), W = IN.win, T = IN.table;
  G.name = 'dugout:int'; G.position.set(L.INT.x, 0, L.INT.z);
  const put = (obj, x, y, z, ry = 0, parent = G) => { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; };
  // floor: trodden earth (bumps, darker at the walls, lighter where walked) + plank mats
  { const g = new THREE.PlaneGeometry(L.INT.w + 3.4, L.INT.d + 3.2, 100, 84); g.rotateX(-PI / 2); g.translate(-1.1, 0, 1.0); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, (fbm(x * 1.4 + 3, z * 1.4 + 9, 3) - .5) * .034 + (fbm(x * 5 + 1, z * 5 + 2, 2) - .5) * .008); uv.setXY(i, x / .8, z / .8); }
    g.computeVertexNormals(); paint(g, COL.dirt, { v: .16, f: 1.1, seed: 4, fn: (x, y, z) => mix3(mix3(COL.dirt, COL.dirtDark, .7 * sst(.6, .05, min(hw - abs(x), hd - abs(z)))), COL.dirtLight, .5 * sst(.9, .2, abs(z - .5)) * sst(-2.6, -1.8, x)) });
    const m = new THREE.Mesh(g, MT.dirt); m.receiveShadow = true; m.name = 'floor'; G.add(m); }
  const boards = (x0, x1, z0, z1, seed) => { const n = round((x1 - x0) / .135), pw = (x1 - x0) / n, R = rng(seed);   // planks along Z on two sleepers along X
    for (const z of [lerp(z0, z1, .2), lerp(z0, z1, .8)]) bagF.add(MT.wood, plank(x1 - x0 - .04, .04, .06, COL.plankDark, seed + z * 7), M4((x0 + x1) / 2, .022, z));
    for (let i = 0; i < n; i++) bagF.add(MT.wood, plank(pw - .012 - .01 * R(), .028, z1 - z0 - .03 * R(), COL.board, seed + i, { v: .16, ax: 2 }), M4(x0 + (i + .5) * pw, .054 + .004 * R(), (z0 + z1) / 2 + (R() - .5) * .03, (R() - .5) * .012, (R() - .5) * .012, (R() - .5) * .02)); };
  boards(-2.56, -.52, .5, 1.4, 11); boards(-.5, 2.12, -.16, .8, 23); boards(-.5, 2.12, .81, 1.76, 37); boards(-1.2, .95, -1.22, -.55, 51);
  // walls: each in its own group (can be hidden for the camera), a dark board behind the logs (a gap never shows emptiness)
  const wall = (name, A, B, side, o, bx) => { const g = new THREE.Group(), bag = new Bag(); g.name = 'wall:' + name; logWall(bag, MT, { A, B, side, col: COL.logIn, r, pitch, ...o }); bag.build(g, { cast: false });
    const bk = new THREE.Mesh(new THREE.BoxGeometry(...bx.s), MT.dark); bk.position.set(...bx.p); g.add(bk); walls[name] = g; G.add(g); return g; };
  wall('N', V3(-hw - .25, 0, -hd - off), V3(hw + .25, 0, -hd - off), V3(0, 0, 1), { rows: 10, seed: 11 }, { s: [L.INT.w + 1.4, 3.2, .05], p: [0, 1.5, -hd - off - .24] });
  wall('S', V3(-hw - .25, 0, hd + off), V3(hw + .25, 0, hd + off), V3(0, 0, -1), { rows: 10, seed: 12 }, { s: [L.INT.w + 1.4, 3.2, .05], p: [0, 1.5, hd + off + .24] });
  const gable = y => { const half = hd * sqrt(clamp((2.36 - y) / .36)); return [hd - half - .04, hd + half + .04]; };
  wall('E', V3(hw + off, 0, -hd), V3(hw + off, 0, hd), V3(-1, 0, 0), { rows: 12, seed: 13, y0: -pitch / 2, span: gable, holes: [{ s0: W.z + hd - W.w / 2 - .055, s1: W.z + hd + W.w / 2 + .055, y0: W.y0 - .03, y1: W.y1 + .03 }] }, { s: [.05, 3.2, L.INT.d + 1.4], p: [hw + off + .3, 1.5, 0] });
  wall('W', V3(-hw - off, 0, -hd), V3(-hw - off, 0, hd), V3(1, 0, 0), { rows: 12, seed: 14, y0: -pitch / 2, span: gable, holes: [{ s0: IN.door.z + hd - IN.door.w / 2 - .1, s1: IN.door.z + hd + IN.door.w / 2 + .1, y0: -1, y1: IN.door.h + .06 }] }, { s: [.05, 3.2, L.INT.d + 1.4], p: [-hw - off - .3, 1.5, 0] });
  // ceiling: logs along X in a shallow arch (the log ends are on the exterior front wall)
  { const g = new THREE.Group(), bag = new Bag(), nC = 20, R = rng(77); g.name = 'ceiling';
    for (let j = 0; j < nC; j++) { const z = -hd + (j + .5) * L.INT.d / nC, rc = .118 * (.94 + .12 * R()); addLog(bag, MT, M4(-1.1, ceilY(z) + rc * .92, z, 0, 0, (R() - .5) * .006), L.INT.w + 3.0, rc, rc * (.94 + .1 * R()), 700 + j, mul(COL.logIn, .9), { capA: false, capB: false, face: PI, ao: .6 }); }
    for (let j = 0; j < 10; j++) { const z = hd + .1 + j * .21, rc = .118 * (.94 + .12 * R()); addLog(bag, MT, M4(-1.1, ceilY(hd) + rc * .92, z, 0, 0, 0), L.INT.w + 3.0, rc, rc, 740 + j, mul(COL.logIn, .9), { capA: false, capB: false, face: PI, ao: .6 }); }   // continuation behind the south wall
    for (const s of [-1, 1]) logWall(bag, MT, { A: V3(s * (hw + off), 0, hd + .3), B: V3(s * (hw + off), 0, hd + 2.3), side: V3(-s, 0, 0), col: COL.logIn, r, pitch, rows: 10, seed: 15 + s });
    for (const s of [-1, 1]) logWall(bag, MT, { A: V3(-hw - 2.6, 0, s * (hd + off)), B: V3(-hw - .32, 0, s * (hd + off)), side: V3(0, 0, -s), col: COL.logIn, r, pitch, rows: 10, seed: 18 + s });
    bag.build(g, { cast: false }); const bk = new THREE.Mesh(new THREE.BoxGeometry(L.INT.w + 1.4, .05, L.INT.d + 1.4), MT.dark); bk.position.y = 2.62; g.add(bk); G.add(g); }
  // shadow shell (invisible, casts shadow): the `dugout` sun passes only through the window opening
  { const sh = (sx, sy, zParam, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, zParam), SHADOW_ONLY); m.position.set(x, y, z); m.castShadow = true; m.name = 'shell'; G.add(m); }, xs = hw + W.depth + .02, zc = W.z, hwz = W.w / 2;
    sh(9 + xs, .3, 18, (xs - 9) / 2, 2.95, 0); sh(9 + xs, 5, .3, (xs - 9) / 2, 1.5, -hd - .75); sh(.03, 5, 9 + zc - hwz, xs, 1.5, (zc - hwz - 9) / 2); sh(.03, 5, 9 - zc - hwz, xs, 1.5, (zc + hwz + 9) / 2); sh(.03, W.y0 + 1, W.w, xs, (W.y0 - 1) / 2, zc); sh(.03, 4 - W.y1, W.w, xs, (W.y1 + 4) / 2, zc); }
  { const vb = new THREE.Mesh(new THREE.BoxGeometry(26, 14, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .010, .009), side: THREE.BackSide })); vb.position.y = 3; vb.name = 'void'; G.add(vb); }
  // window in the east wall and door in the west wall
  const win = windowAsm(MT, { w: W.w, h: W.y1 - W.y0, depth: W.depth, glass: MT.frost, seed: 3 }); put(win.group, hw - .005, (W.y0 + W.y1) / 2, W.z, 0, walls.E);
  put(doorAsm(MT, { w: IN.door.w, h: IN.door.h, seed: 7 }).group, -hw + .005, 0, IN.door.z, PI, walls.W);
  // ── furniture and props ──
  const bag = new Bag(), labels = [];
  const hC = (T.top - .05) / 2, lab = new THREE.MeshStandardMaterial({ map: canvasTex(256, 84, (g, w, h) => { g.clearRect(0, 0, w, h); g.globalAlpha = .82; g.fillStyle = '#1d1e16'; g.font = 'bold 34px Helvetica, Arial, sans-serif'; g.fillText('7,62 KIV.PATR', 6, 36); g.font = 'bold 26px Helvetica, Arial, sans-serif'; g.fillText('880 KPL   SA', 6, 72); }), transparent: false, alphaTest: .4, roughness: .9 });
  for (let i = 0; i < 2; i++) { const lp = crate(bag, MT, M4(T.x + (i ? -.012 : .01), .012 + i * (hC + .004), T.z, 0, i ? .02 : -.015, 0), T.len - .06, hC, T.wid - .05, 40 + i, lab); if (lp) labels.push(lp); }
  for (let i = 0; i < 4; i++) bag.add(MT.wood, plank(T.len + .03, .034, T.wid / 4 - .006, COL.plankLight, 60 + i, { v: .14 }), M4(T.x + (i % 2 ? .012 : -.01), T.top - .017, T.z + (i - 1.5) * T.wid / 4));
  // map (canvas without readable text), pencil, cartridges, matches
  const mapT = canvasTex(512, 360, (g, w, h) => { const R = rng(31); g.fillStyle = '#d9cba4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${150 + R() * 40 | 0},${125 + R() * 30 | 0},${80 + R() * 30 | 0},${.05 + R() * .08})`; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 90, 20 + R() * 60, R() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(110,150,105,.26)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 40 + R() * 70, 25 + R() * 50, R() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(120,96,70,.55)'; g.lineWidth = 1.2; for (let k = 0; k < 9; k++) { const cx = R() * w, cy = R() * h; for (let q = 1; q <= 3; q++) { g.beginPath(); for (let a = 0; a <= 6.4; a += .2) { const rr = q * (14 + 10 * R()) * (1 + .3 * sin(a * 3 + k)); a ? g.lineTo(cx + cos(a) * rr * 1.4, cy + sin(a) * rr) : g.moveTo(cx + rr * 1.4, cy); } g.stroke(); } }
    g.strokeStyle = 'rgba(70,110,160,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 0); g.bezierCurveTo(120, 110, 60, 200, 190, h); g.stroke();
    g.strokeStyle = 'rgba(90,70,50,.8)'; g.lineWidth = 2; g.setLineDash([9, 5]); g.beginPath(); g.moveTo(0, 250); g.bezierCurveTo(160, 190, 300, 290, w, 150); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(180,40,40,.85)'; g.lineWidth = 3; for (const [x, y, a] of [[330, 120, .5], [380, 200, .2], [300, 250, .9]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * 46, y - sin(a) * 46); g.stroke(); g.beginPath(); g.arc(x + cos(a) * 46, y - sin(a) * 46, 5, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(40,60,130,.8)'; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(250, 20); g.bezierCurveTo(280, 130, 230, 230, 270, 340); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(120,100,70,.28)'; g.lineWidth = 2; for (const x of [w / 3, 2 * w / 3]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); });
  { const g = new THREE.PlaneGeometry(.56, .4, 14, 10); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, .004 + .02 * sst(.2, .28, abs(x)) * sst(.12, .2, abs(z)) * (x * z > 0 ? 1 : .3) + .003 * sin(x * 22) * sin(z * 15)); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: mapT, roughness: .9, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; put(m, T.x - .13, T.top, T.z - .02, .16); }
  bag.add(MT.flat, solid(cyl(.0045, .0045, .15, 6), lin('#b8483a')), M4(T.x + .3, T.top + .008, T.z + .21, 0, 1.4, PI / 2));
  for (let i = 0; i < 4; i++) { bag.add(MT.brass, solid(cyl(.0062, .0062, .054, 8), COL.brass), M4(T.x + .02 + i * .022, T.top + .029, T.z - .21 + i * .006)); bag.add(MT.brass, solid(cyl(.0012, .0045, .024, 8), mul(COL.brassDark, 1.2)), M4(T.x + .02 + i * .022, T.top + .067, T.z - .21 + i * .006)); }
  bag.add(MT.flat, solid(rbox(.055, .016, .036, .003), lin('#8a6f4a')), M4(T.x + .1, T.top + .008, T.z + .21, 0, .4, 0));
  // lantern at the east end of the table under the window, mug with steam
  const LAMP_I = +(ctx.Q.get('dg_lamp') ?? 5), FILL_I = +(ctx.Q.get('dg_fill') ?? 2.6);
  const lampK = GEAR.use('lantern') ? GEAR.make('lantern', { I: LAMP_I, shadow: true }) : null, lamp = lampK || lantern(ctx, MT, { I: LAMP_I, shadow: true }); put(lamp.group, T.x + .37, T.top, T.z - .14);
  const cupK = GEAR.use('cup') ? GEAR.make('cup', {}) : null, cup = cupK || mug(MT); put(cup.group, T.x - .42, T.top, T.z - .15, 2.2);
  const steamY = cupK && cupK.steam && cupK.steam.position ? cupK.steam.position.y : (cup.steamY ?? .07), steam = puffs(ctx, MT, { n: 7, life: 2.8, rise: .34, size0: .035, size1: .15, wob: .012, opacity: .2, color: [.62, .58, .54], seed: 5 }); put(steam.group, T.x - .42, T.top + steamY, T.z - .15);
  // stove in the north-east corner, logs next to it
  const stv = stove(ctx, MT, { pipeTop: ceilY(IN.stove.z - .11) + .02, I: 1.3 }); put(stv.group, IN.stove.x, 0, IN.stove.z);
  woodStack(bag, MT, M4(1.36, 0, -hd + .26), { w: .62, h: .42, d: .4, seed: 4 }); for (let i = 0; i < 3; i++) addLog(bag, MT, M4(1.5 + i * .13, .05, -1.42 + i * .07, i, .6 + i * .5, 0), .36, .05, .045, 300 + i, i ? COL.split : COL.bark, { nr: 6, wob: .5, bark: i ? 0 : 1 });
  // bunk by the north wall
  const bnk = bunk(MT, { len: IN.bunk.len, wid: IN.bunk.wid }); put(bnk.group, IN.bunk.x, 0, -hd + IN.bunk.wid / 2 + .03);
  // pegs with a coat and a fur hat on the north wall above the firewood
  { const y = 1.6, x0 = .98, z = -hd + .012; bag.add(MT.wood, plank(.8, .085, .026, COL.plankDark, 81), M4(x0 + .34, y, z + .013)); for (let i = 0; i < 3; i++) bag.add(MT.wood, plank(.024, .024, .11, COL.plankLight, 83 + i, { ax: 2 }), M4(x0 + .06 + i * .28, y + .012, z + .07, -.25, 0, 0));
    bag.add(MT.cloth, coat(3), M4(x0 + .34, y - .02, z + .095, 0, 0, 0)); for (const s of [-1, 1]) bag.add(MT.cloth, solid(tube([[x0 + .34 + s * .19, y - .1, z + .1], [x0 + .34 + s * .25, y - .4, z + .12], [x0 + .34 + s * .24, y - .68, z + .11]], .045, 10, 8), COL.coat, { v: .14 }), M4());
    for (let i = 0; i < 4; i++) bag.add(MT.brass, solid(new THREE.SphereGeometry(.011, 8, 6), COL.brassDark), M4(x0 + .34, y - .2 - i * .14, z + .185 + i * .012));
    const cap = lathe([[0, .135], [.06, .13], [.098, .105], [.11, .055], [.108, 0], [.1, -.012], [0, -.012]], 22); const cp = cap.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + .09 * (vnoise(cp.getX(i) * 60, cp.getY(i) * 60 + cp.getZ(i) * 45) - .5); cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * k, cp.getZ(i) * k * 1.12); } cap.computeVertexNormals();
    bag.add(MT.cloth, solid(cap, COL.fur, { v: .3, f: 30, fn: (x, yy) => yy < .075 ? mix3(COL.fur, COL.furDark, .5) : 1 }), M4(x0 + .06, y - .045, z + .13, .5, 0, .1));
    bag.add(MT.flat, solid(cyl(.016, .016, .006, 12), lin('#e8e8ea'), { fn: (x, yy, zz) => hypot(x, zz) < .009 ? lin('#2f55a8') : 1 }), M4(x0 + .06, y - .01, z + .255, PI / 2 + .5, 0, 0));
    bag.add(MT.cloth, solid(rbox(.2, .22, .08, .035), lin('#8c8672'), { v: .14 }), M4(x0 + .62, y - .2, z + .07, 0, 0, .05)); bag.add(MT.cloth, solid(tube([[x0 + .56, y - .1, z + .07], [x0 + .62, y + .02, z + .08], [x0 + .68, y - .1, z + .07]], .009, 10, 5), COL.leather), M4()); }
  // rack with two rifles (the third slot is empty) on the east wall right of the window
  { const z = IN.rack.z, x = hw - .012; bag.add(MT.wood, plank(.03, .1, .9, COL.plankDark, 91), M4(x - .015, 1.42, z)); bag.add(MT.wood, plank(.16, .035, .9, COL.plank, 92), M4(x - .08, .16, z)); for (const s of [-1, 1]) bag.add(MT.wood, plank(.14, .16, .03, COL.plankDark, 93 + s), M4(x - .07, .08, z + s * .42));
    for (let i = 0; i < 4; i++) bag.add(MT.wood, plank(.085, .028, .028, COL.plankLight, 95 + i), M4(x - .07, 1.42, z - .39 + i * .26));
    for (let i = 0; i < 2; i++) rifleParts(bag, MT, M4(x - .1 + .012 * i, .178, z - .26 + i * .26, 0, PI / 2 + (i ? .12 : -.08), PI / 2 - .045), 5 + i); }
  // shelf with tin cans and a bottle on the east wall left of the window, tally board leaning under the window
  { const z = -1.22, x = hw - .012, y = 1.52; bag.add(MT.wood, plank(.15, .024, .56, COL.plank, 101), M4(x - .075, y, z)); for (const s of [-1, 1]) bag.add(MT.wood, plank(.12, .1, .022, COL.plankDark, 102 + s), M4(x - .06, y - .06, z + s * .22));
    bag.add(MT.enamel, solid(cyl(.04, .04, .1, 14), COL.tin, { v: .12 }), M4(x - .07, y + .062, z - .18)); bag.add(MT.enamel, solid(cyl(.034, .034, .075, 14), lin('#7c5c40'), { v: .12 }), M4(x - .08, y + .05, z - .06));
    bag.add(MT.glass, solid(lathe([[0, 0], [.03, 0], [.032, .01], [.032, .12], [.013, .16], [.012, .2], [0, .2]], 14), COL.glassGreen), M4(x - .07, y + .012, z + .07)); bag.add(MT.flat, solid(rbox(.07, .045, .11, .004), lin('#a59373')), M4(x - .07, y + .035, z + .2, 0, .15, 0)); }
  const tallyT = canvasTex(128, 384, (g, w, h) => { const R = rng(8); g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(38,26,18,.9)'; g.lineWidth = 5; g.lineCap = 'round'; let n = 0; for (let row = 0; row < 5 && n < 22; row++) for (let k = 0; k < 2 && n < 22; k++) { const x0 = 14 + k * 58, y0 = 22 + row * 70;
    for (let i = 0; i < 4 && n < 22; i++, n++) { g.beginPath(); g.moveTo(x0 + i * 10 + R() * 2, y0); g.lineTo(x0 + i * 10 + R() * 3, y0 + 44); g.stroke(); } if (n < 22) { g.beginPath(); g.moveTo(x0 - 6, y0 + 36); g.lineTo(x0 + 38, y0 + 8); g.stroke(); n++; } } });
  { const x = hw - .1, z = .06, pv = new THREE.Group(); bag.add(MT.wood, plank(.022, .62, .2, COL.plankLight, 111, { ax: 1, v: .16 }), M4(x, .31, z, 0, 0, -.13));
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(.17, .52), new THREE.MeshStandardMaterial({ map: tallyT, alphaTest: .4, roughness: .9 })); tp.rotation.y = -PI / 2; tp.position.set(-.0122, .02, 0); tp.receiveShadow = true; pv.position.set(x, .31, z); pv.rotation.z = -.13; pv.add(tp); G.add(pv); }
  // bucket, felt boots by the door, small crate by the south wall
  bag.add(MT.enamel, solid(lathe([[0, 0], [.1, 0], [.105, .008], [.13, .25], [.134, .256], [.126, .25], [.098, .014], [0, .012]], 20), COL.tin, { v: .14 }), M4(-hw + .32, 0, -.25)); bag.add(MT.iron, solid(new THREE.TorusGeometry(.13, .005, 5, 20, PI), COL.iron), M4(-hw + .32, .25, -.25, .9, 0, 0));
  for (const s of [0, 1]) { bag.add(MT.cloth, solid(cyl(.058, .062, .3, 12), mul(COL.wool, .9), { v: .12 }), M4(-hw + .3 + s * .16, .19, 1.72 + s * .03, s * .1, 0, s ? .12 : -.05)); bag.add(MT.cloth, solid(rbox(.11, .09, .25, .04), mul(COL.wool, .9), { v: .12 }), M4(-hw + .3 + s * .16, .045, 1.66 + s * .03, 0, s ? .3 : -.1, 0)); }
  crate(bag, MT, M4(-1.55, 0, -.25, 0, 1.2, 0), .52, .3, .34, 71, null);
  bag.build(G); for (const lp of labels) { lp.receiveShadow = true; G.add(lp); }
  bagF.build(G);
  // small things on the ground: chips by the firewood and stove, straw by the bunks
  { const n = 150, R = rng(404), im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .95 }), n), dm = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const straw = i < 80, x = straw ? lerp(-1.4, 1.0, R()) : 1.0 + R() * 1.35, z = straw ? -1.25 + R() * .85 + (R() < .3 ? 1.2 * R() : 0) : -1.95 + R() * .95; dm.position.set(x, .012 + .012 * R(), z); dm.rotation.set((R() - .5) * .4, R() * TAU, (R() - .5) * .4); dm.scale.set(straw ? .05 + .08 * R() : .02 + .04 * R(), straw ? .003 : .006, straw ? .004 : .012 + .012 * R()); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix);
      im.setColorAt(i, straw ? c.setRGB(.42 + .2 * R(), .34 + .14 * R(), .16 + .08 * R()) : c.setRGB(.5 + .2 * R(), .4 + .14 * R(), .26 + .1 * R())); }
    im.receiveShadow = true; im.name = 'chips'; G.add(im); }
  // ── light: window beam (only shows the light; the engine's sun does the lighting), dust in the beam, reflection of the cold patch from the floor ──
  const tv = SUN.clone().negate(), dz = W.depth * abs(SUN.z / SUN.x), dy = W.depth * SUN.y / abs(SUN.x), yb = W.y0 + .02, yt = W.y1 - dy - .02, za = W.z - W.w / 2 + dz + .02, zb = W.z + W.w / 2 - .02;
  const beamK = +(ctx.Q.get('dg_beam') ?? .3), bm = lightBeam(ctx, { quad: [V3(hw - .03, yb, za), V3(hw - .03, yb, zb), V3(hw - .03, yt, zb), V3(hw - .03, yt, za)], travel: tv, len: (yt / -tv.y) * .98, col: [.5, .68, 1], k: beamK, soft: .3, fade: .3 }); G.add(bm.mesh);
  const sC = ((yb + yt) / 2) / -tv.y, patch = V3(hw + tv.x * sC, .06, (za + zb) / 2 + tv.z * sC);
  const bounce = new THREE.PointLight(new THREE.Color(.5, .66, 1), .45, 0, 2); bounce.position.set(patch.x, .5, patch.z); G.add(bounce);
  const fill = new THREE.PointLight(new THREE.Color(1, .66, .38), FILL_I, 0, 2); fill.position.set(.95, 1.05, -.3); G.add(fill);
  const moteN = 54, mp = new Float32Array(moteN * 3), ms = new Float32Array(moteN * 4), Rm = rng(909); for (let i = 0; i < moteN * 4; i++) ms[i] = Rm();
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('aS', new THREE.Float32BufferAttribute(ms, 4));
  const moteU = { uTime: ctx.U.time, uO: { value: V3(hw - .05, yb, za) }, uA: { value: V3(0, 0, zb - za) }, uB: { value: V3(0, yt - yb, 0) }, uT: { value: tv.clone().multiplyScalar((yt / -tv.y) * .9) }, uPx: { value: 3.2 * (ctx.S || 1) }, uK: { value: 1 } };
  const motes = new THREE.Points(mg, additive(new THREE.ShaderMaterial({ uniforms: moteU,
    vertexShader: `attribute vec4 aS; uniform float uTime, uPx; uniform vec3 uO, uA, uB, uT; varying float vA;
      void main(){ float u = fract(aS.z + uTime * (.006 + .008 * aS.w)); vec3 p = uO + uA * (.08 + .84 * aS.x) + uB * (.08 + .84 * aS.y) + uT * u; p += .035 * vec3(sin(uTime * .31 + aS.x * 40.), sin(uTime * .23 + aS.y * 50.), cos(uTime * .27 + aS.w * 60.));
        vA = smoothstep(0., .06, u) * smoothstep(1., .8, u) * pow(.5 + .5 * sin(uTime * (1.2 + 2.6 * aS.w) + aS.x * 60.), 3.); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (.6 + .9 * aS.w); }`,
    fragmentShader: 'uniform float uK; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.62, .8, 1.) * 2.2 * uK * vA * smoothstep(.5, .1, d), 1.); }' })));
  motes.frustumCulled = false; motes.renderOrder = 5; motes.name = 'motes'; G.add(motes);
  // ambient light: cold above (window reflected from the ceiling), warm below (lamp and stove reflected from the ground), window and lamp blobs for metal highlights
  const ek = +(ctx.Q.get('dg_env') ?? 1.7), env = makeEnv(ctx, { top: [.165 * ek, .195 * ek, .28 * ek], mid: [.22 * ek, .21 * ek, .22 * ek], bot: [.30 * ek, .22 * ek, .15 * ek],
    glints: [{ dir: [1, .25, W.z / 3], col: [.45, .62, 1], k: .55, a: .9 }, { dir: [.7, -.25, -.1], col: [1, .58, .26], k: .4, a: .8 }] });
  ctx.envs.winter_dugout_in = env; ctx.envs.winter_dugout = env; ctx.onState.push(name => { if (name === 'winter_dugout') { ctx.envs.winter_dugout = ctx.envs.winter_dugout_in = env; ctx.scene.environment = env; } });
  G.updateMatrixWorld(true);
  // ── places, cameras, interface ──
  const Wd = (x, y, z) => { const v = V3(x, y, z).applyMatrix4(G.matrixWorld); return [v.x, v.y, v.z]; }, hv = V3(tv.x, 0, tv.z).normalize(), ax = hv.clone().negate(), rt = V3(-ax.z, 0, ax.x);
  const sG = 1.6, g0 = V3(hw - .03 + hv.x * sG, 0, (za + zb) / 2 + hv.z * sG), pO = g0.clone().addScaledVector(rt, -.66), pF = g0.clone().addScaledVector(rt, .66), cTwo = g0.clone().addScaledVector(ax, -4.6);
  const spots = { officer: { pos: Wd(pO.x, IN.stand, pO.z), yaw: atan2(pF.x - pO.x, pF.z - pO.z) }, farmer: { pos: Wd(pF.x, IN.stand, pF.z), yaw: atan2(pO.x - pF.x, pO.z - pF.z) },
    table: { pos: Wd(T.x - .075, T.top + .03, T.z + .115), yaw: atan2(1.05, -.27) }, rifleHand: { pos: Wd(g0.x, 1.16, g0.z), yaw: 0 } };
  const cams = { two: [Wd(cTwo.x, 1.5, cTwo.z), Wd(g0.x, 1.0, g0.z), 54], table: [Wd(T.x - 1.25, 1.22, T.z + .92), Wd(T.x + .12, T.top + .13, T.z - .02), 40], stove: [Wd(-1.2, 1.45, 1.3), Wd(.95, .62, -1.75), 58],
    wide: [Wd(-hw - 1.2, 1.5, .55), Wd(hw, .95, -.2), 58], window: [Wd(.55, 1.05, 1.5), Wd(hw, 1.2, W.z + .25), 46] };
  const cut = { two: ['S'], table: [], stove: [], wide: ['W'], window: [] };
  const open = (...names) => { for (const k in walls) walls[k].visible = !names.includes(k); };
  let lampOn = 1, stoveOn = 1; const lampPos = V3(T.x + .37, T.top + .17, T.z - .14).applyMatrix4(G.matrixWorld);
  open('S');
  return { group: G, spots, cams, walls, open, view(n) { open(...(cut[n] || [])); return cams[n]; }, lamp, stove: stv, beam: bm, bounce, env, patch: Wd(patch.x, patch.y, patch.z),
    key: { pos: lampPos, key: [1.0, .93, .84], amb: [.80, .84, 1.0] },
    setLamp(k) { lampOn = k; }, setStove(k) { stoveOn = k; }, setBeam(k) { bm.set(k); moteU.uK.value = k / max(beamK, 1e-3); },
    update(t) { const f1 = 1 + .045 * sin(t * 7.3) + .03 * sin(t * 12.7 + 1.3), f2 = 1 + .09 * sin(t * 5.1 + .7) + .06 * sin(t * 9.7 + 2.1) + .04 * sin(t * 17.3);
      if (lampK && lamp.update) lamp.update(t); lamp.set(lampOn, f1); stv.set(stoveOn, f2); steam.update(t); } };
}

// ── EXTERIOR ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const EX = { halfW: 2.25, wallY: 1.72, rise: .40, depth: 2.7, r: .118, pitch: .21, door: { w: .82, h: 1.5 }, win: { z: 1.36, y0: 1.02, y1: 1.40, w: .46 } };
const roofY = z => EX.wallY + EX.rise * (1 - (z / 2.3) ** 2);                    // top of the front wall / underside of the roof logs at place z (local)
const skiZ = x => { const u = max(0, x - 2) / (-2.2 - (L.P.dugoutDoor.pos[0] + 2)); return (1.5 - L.P.dugoutDoor.pos[2]) * u + 3.2 * sin(u * 5.5) * sin(u * PI); };   // ski track of sets/winter_front.js (from the door + 2 m toward the sniper's post) in local coordinates
const pathZ = x => skiZ(x) * sst(1.4, 4.2, x);                                    // path axis from the door: straight from the yard, then along the ski track
// snow height above the terrain in bunker-local coordinates (x = out of the door to the east, z = south): bank, wings by the front wall, piled snow around, cleared yard and path
function siteLocal(x, z) {
  const az = abs(z), n1 = fbm(x * .33 + 3, z * .33 + 7, 3) - .5, n2 = fbm(x * 1.2 + 11, z * 1.2 + 5, 2) - .5;
  const a2 = az + n1 * 1.3, lat = a2 < 2.6 ? 2.86 - .5 * (a2 / 2.6) ** 2 : 2.36 * pow(1 - sst(2.6, 8.6, a2), 1.25), back = 1 - sst(-4.2, -11.2, x + n1 * 1.6);
  const f0 = lerp(-.45, 1.3 + .5 * n2, sst(2.25, 2.95, az)), bank = lat * back * sst(f0, f0 - 2.0, x) * (1 + .1 * n1);
  const dC = hypot(max(0, x - 1.2) * .8, max(0, az - 2.2)), apron = .28 * (1 - sst(.8, 4.6, dC + n1 * 1.2)) * sst(-.4, .3, x + (az > 2.2 ? 1 : 0)) * (1 - clamp(bank / 1.1));
  const hwP = lerp(2.08, .95, sst(1.1, 3.1, x)), dP = abs(z - pathZ(x)), inP = x > -.2 ? 1 - sst(hwP, hwP + .34, dP + .1 * n2) : 0, fade = 1 - sst(5.5, 10, x);
  const berm = .08 * exp(-(((dP - hwP - .4) / .32) ** 2)) * sst(.2, 1.2, x) * fade * (1 + n2);
  let h = bank + apron + berm; h = lerp(h, .02 + .012 * n2, inP * lerp(.25, 1, fade) * sst(-.25, .05, x));
  return h;
}
function buildExterior(ctx, MT, GEAR, S, K, { backdrop = false } = {}) {
  const G = new THREE.Group(), xF = L.P.dugoutDoor.pos[0], cz = L.P.dugoutDoor.pos[2], y0 = L.groundH(xF + 1, cz), cx = xF + 2, upd = [];
  G.name = 'dugout:ext';
  const edge = (x, z) => max(sst(9.5, 13.5, x - xF), sst(-8.6, -12.8, x - xF), sst(10, 14.4, abs(z - cz)));
  const siteH = (x, z) => L.groundH(x, z) + lerp(siteLocal(x - xF, z - cz) + .06, -.35, edge(x, z));
  const B = new THREE.Group(); B.position.set(xF, y0 + .04, cz); G.add(B);   // bunker local frame: x out of the door, z south
  // ── place snow: fine terrain patch (bank, wings, yard, path) above the world terrain ──
  let site = null, snowM = null;
  if (S && S.terrain) { try { site = S.terrain(ctx, { h: siteH, cx, cz, rings: [[7.2, .1], [15.2, .4]] }); G.add(site.group); snowM = site.mesh.material;
      const A = site.mesh.geometry.attributes.aSnow, P = site.mesh.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) - xF, z = P.getZ(i) - cz, hwP = lerp(2.08, .95, sst(1.1, 3.1, x)); if (x > -.2 && x < 11) A.setY(i, (1 - sst(hwP - .1, hwP + .25, abs(z - pathZ(x)))) * (1 - sst(6, 10, x)) * .9); } A.needsUpdate = true;
    } catch (e) { console.warn('dugout: snow terrain failed: ' + e.message); site = null; } }
  if (!site) { const n = 150, g = new THREE.PlaneGeometry(30, 30, n, n); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, siteH(x, z), z); } g.computeVertexNormals();
    snowM = new THREE.MeshStandardMaterial({ color: PAL.snow, roughness: .9 }); const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; m.name = 'site'; G.add(m); }
  const capOf = o => { if (S && S.cap) { try { return S.cap(ctx, o).group; } catch (e) { console.warn('dugout: cap failed: ' + e.message); } } const g = new THREE.SphereGeometry(.5, 20, 12); g.scale(o.w * 1.1, o.t * 2.2, o.d * 1.1); g.translate(0, o.t * .3, 0); const m = new THREE.Mesh(g, snowM); m.castShadow = m.receiveShadow = true; return m; };
  // ── log cabin: front wall with door and window, side walls, roof logs with end caps ──
  const bag = new Bag(), { halfW, r, pitch } = EX, D = EX.door, Wn = EX.win;
  const front = y => { const half = y <= EX.wallY + .02 ? halfW : halfW * sqrt(clamp((EX.wallY + EX.rise + .1 - y) / (EX.rise + .08))); return [halfW - half, halfW + half]; };
  logWall(bag, MT, { A: V3(-.02, 0, -halfW), B: V3(-.02, 0, halfW), rows: 10, r, pitch, seed: 201, col: COL.logOut, side: V3(1, 0, 0), caps: [true, true], bark: .25,
    span: (y, i) => { const [a, b] = front(y), e = i % 2 ? .26 : .1; return [a - (y <= EX.wallY ? e : 0), b + (y <= EX.wallY ? e : 0)]; },
    holes: [{ s0: halfW - D.w / 2 - .09, s1: halfW + D.w / 2 + .09, y0: -1, y1: D.h + .06 }, { s0: halfW + Wn.z - Wn.w / 2 - .05, s1: halfW + Wn.z + Wn.w / 2 + .05, y0: Wn.y0 - .03, y1: Wn.y1 + .03 }] });
  for (const s of [-1, 1]) logWall(bag, MT, { A: V3(-EX.depth, 0, s * (halfW - .02)), B: V3(-.02, 0, s * (halfW - .02)), rows: 9, r, pitch, y0: -pitch / 2, seed: 210 + s, col: COL.logOut, side: V3(0, 0, s), caps: [false, true], bark: .25, span: (y, i) => [0, EX.depth - .02 + (i % 2 ? .12 : .28)] });
  { const n = 16, R = rng(88); for (let j = 0; j < n; j++) { const z = -2.3 + j * 4.6 / (n - 1), rr = .155 * (.9 + .2 * R()), x1 = .34 + .16 * R(); addLog(bag, MT, logBetween(V3(-EX.depth - .1, roofY(z) + rr, z), V3(x1, roofY(z) + rr + .01, z), R() * TAU), x1 + EX.depth + .1, rr, rr * (.92 + .1 * R()), 900 + j, COL.logOut, { capA: false, capB: true, bark: .3, endK: 1.02 }); } }
  bag.build(B);
  put2(B, doorAsm(MT, { w: D.w, h: D.h, seed: 17 }).group, .1, 0, 0, PI);
  const win = windowAsm(MT, { w: Wn.w, h: Wn.y1 - Wn.y0, depth: .15, glass: MT.frostWarm, seed: 9 }); put2(B, win.group, .1, (Wn.y0 + Wn.y1) / 2, Wn.z, PI);
  // ── snow cushion on the roof (overhang above the log ends), small cushions on the protruding log ends, icicles ──
  { const x0 = -EX.depth - .05, x1 = .56, yRef = roofY(2.3) + .29, c = capOf({ w: x1 - x0, d: 5.5, t: .5, seed: 6, round: .45, overhang: .2, sag: .16, base: (x, z) => max(roofY(clamp(z, -2.3, 2.3)) + .3 - yRef, -.02) }); c.position.set((x0 + x1) / 2, yRef, 0); B.add(c);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const c2 = capOf({ w: .32, d: .3, t: .09, seed: 30 + i + s, round: .9 }); c2.position.set(-.02, r + (2 * i + 1) * pitch + r * .85, s * (halfW + .14)); B.add(c2); }
    const c3 = capOf({ w: .2, d: D.w + .3, t: .07, seed: 41, round: .5 }); c3.position.set(.08, D.h + .13, 0); B.add(c3); const c4 = capOf({ w: .14, d: Wn.w + .22, t: .05, seed: 42, round: .6 }); c4.position.set(.15, Wn.y0 - .08, Wn.z); B.add(c4);
    const R = rng(515), ib = new Bag(); for (let i = 0; i < 22; i++) { const z = -2.5 + 5 * R(), len = .07 + .26 * R() * R(), rr = .011 + .012 * R(); ib.add(MT.ice, new THREE.ConeGeometry(rr, len, 6).rotateX(PI), M4(.5 + .1 * R(), roofY(clamp(z, -2.3, 2.3)) + .31 - len / 2 - .03 * R(), z)); } ib.build(B, { cast: false }); }
  // ── small chimney with smoke ──
  const bag2 = new Bag(), chim = V3(-1.35, 0, -1.45), chY = roofY(chim.z) + .55;
  bag2.add(MT.iron, solid(cyl(.062, .066, 1.25, 16, true), COL.pipe, { v: .18, f: 2, fn: (x, y) => 1 - .35 * sst(.2, .6, y) }), M4(chim.x, chY + .35, chim.z, 0, 0, .03)); bag2.add(MT.iron, solid(cyl(.07, .07, .035, 16, true), COL.ironLight), M4(chim.x, chY + .5, chim.z));
  bag2.add(MT.iron, solid(new THREE.ConeGeometry(.13, .07, 14, 1, true), COL.iron), M4(chim.x - .018, chY + 1.06, chim.z)); for (let i = 0; i < 3; i++) bag2.add(MT.iron, solid(cyl(.005, .005, .1, 5), COL.iron), M4(chim.x - .018 + .06 * cos(i * 2.1), chY + .99, chim.z + .06 * sin(i * 2.1)));
  const smoke = puffs(ctx, MT, { n: 16, life: 7.5, rise: 3.6, size0: .22, size1: 2.4, wind: [1.5, .7], wob: .05, opacity: .5, color: [.9, .9, .94], seed: 9 }); smoke.group.position.set(chim.x - .018, chY + 1.08, chim.z); B.add(smoke.group);
  ctx.onState.push((name, St) => { if (!St || !St.col) return; const k = name === 'gold' ? .95 : .9; smoke.setColor([lerp(.82, St.col[0], .5) * k, lerp(.86, St.col[1], .5) * k, lerp(.95, St.col[2], .5) * k]); });
  // ── ski rack right of the door (north), firewood under the window on the left (south), chopping block with an axe, shovel, lantern on a hook ──
  { const zr = -1.68, xr = .58; for (const s of [-1, 1]) addLog(bag2, MT, M4(xr, .62, zr + s * .52, 0, 0, PI / 2), 1.3, .04, .034, 610 + s, COL.logOut, { nr: 8, bark: .5 }); addLog(bag2, MT, M4(xr, 1.12, zr, 0, PI / 2, 0), 1.3, .03, .03, 613, COL.logOut, { nr: 8, bark: .5 });
    for (let i = 0; i < 4; i++) { const g = skiG(2.02 + .06 * (i % 2), 620 + i); bag2.add(MT.wood, g, M4(xr + .34 - .02 * i, .0, zr - .36 + i * .2 + (i > 1 ? .06 : 0), 0, PI, PI / 2 - .2 - .015 * i)); }
    for (let i = 0; i < 2; i++) { const px = xr + .2, pz = zr + .44 + i * .07, m = M4(px, 0, pz, .04 * (i ? 1 : -1), 0, -.14); bag2.add(MT.wood, paint(cyl(.009, .011, 1.42, 7).translate(0, .71, 0), COL.ski, { v: .12 }), m); bag2.add(MT.flat, solid(new THREE.TorusGeometry(.062, .006, 5, 16).rotateX(PI / 2).translate(0, .16, 0), COL.leather), m); bag2.add(MT.flat, solid(cyl(.013, .013, .13, 7).translate(0, 1.36, 0), COL.leather), m); } }
  woodStack(bag2, MT, M4(.36, 0, 1.52, 0, PI / 2, 0), { w: 1.1, h: .7, d: .42, seed: 8 });
  { const c = capOf({ w: .5, d: 1.16, t: .11, seed: 51, round: .4 }); c.position.set(.36, .7, 1.52); B.add(c); }
  { const bx = 1.45, bz = 1.45; addLog(bag2, MT, M4(bx, .22 + siteLocal(bx, bz), bz, 0, 0, PI / 2), .44, .19, .2, 640, COL.bark, { nr: 12, bark: 1, endK: 1.05 });
    bag2.add(MT.wood, plank(.03, .62, .04, COL.plankLight, 641, { ax: 1 }), M4(bx + .1, .7 + siteLocal(bx, bz), bz, 0, 0, -.5)); bag2.add(MT.iron, solid(rbox(.05, .16, .03, .008), COL.ironLight, { v: .15 }), M4(bx - .02, .5 + siteLocal(bx, bz), bz, 0, 0, -.5));
    for (let i = 0; i < 4; i++) addLog(bag2, MT, M4(bx + .35 * cos(i * 1.9), .08 + siteLocal(bx, bz), bz + .4 * sin(i * 1.9) - .1, i, i * 1.3, .1), .36, .05, .045, 650 + i, COL.split, { nr: 6, wob: .5 }); }
  { const sx = 2.9, zParam = 1.75, m = M4(sx, siteLocal(sx, zParam) - .12, zParam, .1, .6, .16); bag2.add(MT.wood, paint(cyl(.017, .017, 1.05, 8).translate(0, .78, 0), COL.plankLight, { v: .1 }), m); bag2.add(MT.iron, solid(rbox(.2, .3, .012, .006).translate(0, .14, 0), COL.ironLight, { v: .2 }), m); bag2.add(MT.wood, paint(cyl(.016, .016, .13, 8).rotateZ(PI / 2).translate(0, 1.32, 0), COL.plankLight), m); }
  bag2.add(MT.iron, solid(tube([[.1, 1.72, .66], [.26, 1.76, .66], [.33, 1.72, .66], [.33, 1.66, .66]], .007, 12, 5), COL.iron), M4());
  bag2.build(B);
  const lan = lantern(ctx, MT, { I: 1.25 }); put2(B, lan.group, .33, 1.31, .66); lan.group.scale.setScalar(.95);
  // field telephone wire from the cabin corner to a spruce
  { const g = tube([[-.1, 1.62, -2.3], [-1.6, 2.2, -3.6], [-3.4, 3.15, -4.55]], .006, 20, 4); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: .7 })); m.castShadow = false; B.add(m); }
  // boot prints on the yard and path, skis stuck in the snow by the rack
  if (S && S.tracks && site) { try { const W2 = (x, z) => [xF + x, cz + z]; const tr = (pts, kind) => G.add(S.tracks(ctx, { pts: pts.map(p => W2(p[0], p[1])), kind, h: site }).group);
      const main = []; for (let x = .4; x <= 10.6; x += .6) main.push([x, pathZ(x) + .58 + .02 * sin(x * 1.7)]); tr(main, 'boots');                               // footprints along the ski track (the print strips must not overlap)
      tr([[2.3, -.6], [1.6, -.62], [1.0, -.6], [.45, -.58]], 'boots'); tr([[1.3, 1.25], [1.02, 1.45], [.74, 1.56]], 'boots'); tr([[1.35, -1.3], [1.1, -1.5], [.9, -1.62]], 'boots');
      const sk = []; for (let x = 2.5; x <= 11.2; x += .7) sk.push([x, pathZ(x) - .28]); tr(sk, 'ski'); } catch (e) { console.warn('dugout: tracks failed: ' + e.message); } }
  if (GEAR.use('skis')) { const sk = GEAR.make('skis', { len: 2.05 }); if (sk) { put2(B, sk.group, 1.3, siteLocal(1.3, -2.75) + .02, -2.75, .7); } }
  // ── spruces on the bank and by the clearing (inside the radius where the L.forestK forest plants nothing) ──
  const trees = new THREE.Group(); trees.name = 'dugout:trees'; G.add(trees);
  const TREES = [[-5.6, -4.6, 10.5, 3, 0], [-6.1, 3.0, 13, 5, 0], [-8.4, 8.6, 11, 9, 1], [-2.6, 7.2, 7.5, 8, 0], [-2.2, -7.6, 8.5, 11, 0], [-9.8, -2.2, 11.5, 13, 1], [1.2, -5.6, 3.4, 15, 0], [-.6, 4.4, 2.3, 17, 0]];
  for (const [x, z, h, seed, lod] of TREES) { const wx = xF + x, wz = cz + z, y = siteH(wx, wz) - .06; let g = null;
    if (K && K.spruce) { try { g = K.spruce({ h, seed, lod }).group; } catch (e) { g = null; } }
    if (!g) { g = new THREE.Group(); const tr = new THREE.Mesh(cyl(.1, .16, h * .25, 8), new THREE.MeshStandardMaterial({ color: PAL.bark, roughness: .9 })); tr.position.y = h * .125; g.add(tr); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * .2 * (1 - i / 7), h * .24, 9), new THREE.MeshStandardMaterial({ color: PAL.spruce, roughness: .9 })); c.position.y = h * (.22 + i * .13); c.castShadow = true; g.add(c); } }
    g.position.set(wx, y, wz); g.rotation.y = seed * 1.3; trees.add(g); }
  if (K && K.sapling) for (const [x, z, h, s] of [[2.7, -3.3, 1.3, 2], [4.4, 3.2, 1.0, 4], [6.2, -6.0, 1.6, 6], [-.6, 5.2, 1.2, 7]]) { try { const a = K.sapling({ h, seed: s }); a.group.position.set(xF + x, siteH(xF + x, cz + z) - .03, cz + z); trees.add(a.group); } catch (e) { /* no sapling */ } }
  // ── backdrop for the demo (world terrain, forest by L.forestK): sets/winter_front.js supplies it in the full scene ──
  let bd = null;
  if (backdrop) { bd = new THREE.Group(); bd.name = 'dugout:backdrop'; G.add(bd);
    if (S && S.terrain) { try { bd.add(S.terrain(ctx, { h: L.groundH, cx: L.CAMP.x, cz: L.CAMP.z, rings: [[18, .5], [70, 2], [260, 8]] }).group); } catch (e) { console.warn('dugout: backdrop terrain failed: ' + e.message); } }
    if (K && K.forest) { try { const f = K.forest({ area: { x0: L.CAMP.x - 120, x1: L.CAMP.x + 110, z0: L.CAMP.z - 120, z1: L.CAMP.z + 120 }, density: L.forestK, h: L.groundH, seed: 56, near: { x: L.CAMP.x, z: L.CAMP.z }, rNear: 34, rMid: 120, avoid: [{ x: xF + 6.7, z: cz - 2.6, r: 3.2 }, { x: xF + 9, z: cz, r: 2.5 }, ...avoid()] }); bd.add(f.group); upd.push(t => f.update(t)); } catch (e) { console.warn('dugout: les kulisy failed: ' + e.message); } } }
  G.updateMatrixWorld(true);
  const Wl = (x, y, z) => [xF + x, y0 + .04 + y, cz + z], gy = (x, z) => siteLocal(x, z) + .02;
  const spots = { door: { pos: Wl(.45, gy(.45, 0), 0), yaw: PI / 2 }, officer: { pos: Wl(.8, gy(.8, -.82), -.82), yaw: PI / 2 + .5 }, farmer: { pos: Wl(1.75, gy(1.75, .3), .3), yaw: -PI / 2 + .4 } };
  const cams = { main: [Wl(6.7, 1.5, -2.6), Wl(.2, 1.3, .1), 46], front: [Wl(8.6, 1.55, .5), Wl(0, 1.5, 0), 42], side: [Wl(5.2, 1.35, 5.4), Wl(-.4, 1.5, -.3), 50] };
  const shadow = { cx: xF - 1, cy: y0, cz, half: 22, dist: 110 };
  const fitShadow = (o = shadow) => { const c = ctx.sun.shadow.camera, half = o.half, dist = o.dist ?? 110, R2 = half * 2.2 + 40, near = max(1, dist - R2), far = dist + R2;
    if (c.right !== half || c.near !== near || c.far !== far) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near, far }); c.updateProjectionMatrix(); }
    ctx.sun.target.position.set(o.cx, o.cy ?? 0, o.cz); ctx.sun.position.copy(ctx.sunDir).multiplyScalar(dist).add(ctx.sun.target.position); ctx.sun.target.updateMatrixWorld(); ctx.sun.updateMatrixWorld(); };
  return { group: G, spots, cams, shadow, fitShadow, siteH, smoke, lantern: lan, trees, backdrop: bd, local: B,
    update(t) { smoke.update(t); lan.set(1, 1 + .04 * sin(t * 6.9 + 1) + .03 * sin(t * 13.1)); for (const f of upd) f(t); } };
}
// tree-free circles: clearings from the dugout toward the sun of the `day` and `gold` states (a sun 14–17° above the horizon would otherwise shade the whole clearing of radius 13 m with forest).
// Pure function of the world layout: pass it to the world forest, sets/winter_front.js build(ctx, { avoid: avoid() }).
export function avoid() {
  const out = [], xF = L.P.dugoutDoor.pos[0], cz = L.P.dugoutDoor.pos[2];
  for (const [n, x0, d1] of [['day', .5, 54], ['gold', -1, 66]]) { const sn = L.STATES[n].sun, l = hypot(sn.x, sn.z); for (let d = 11; d <= d1; d += 5) out.push({ x: xF + x0 + sn.x / l * d, z: cz + sn.z / l * d, r: 7 }); }
  return out;
}
function put2(parent, obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; }
// ski: a strip with a bent tip, heel at the origin, length along +X, top +Y
function skiG(len, seed) {
  const n = 26, tip = .3, x1 = len - tip, Rt = tip / 1.0, pos = [], idx = [], w = .078, th = .013;
  for (let j = 0; j <= n; j++) { const s = j / n * len, x = s <= x1 ? s : x1 + Rt * sin((s - x1) / Rt), y = s <= x1 ? .008 * sin(PI * s / x1) : Rt * (1 - cos((s - x1) / Rt)), a = s <= x1 ? 0 : (s - x1) / Rt, nx = -sin(a), ny = cos(a), ww = w * (s > x1 ? lerp(1, .25, pow((s - x1) / tip, 2)) : 1) / 2;
    pos.push(x, y, -ww, x, y, ww, x + nx * th, y + ny * th, ww, x + nx * th, y + ny * th, -ww); }
  for (let j = 0; j < n; j++) for (let k = 0; k < 4; k++) { const a = j * 4 + k, b = j * 4 + (k + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); woodUV(g, 0, seed);
  return paint(g, COL.ski, { v: .16, f: 2, seed, fn: (x) => 1 - .3 * sst(len * .82, len, x) });
}

// ── build ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const MT = kit(ctx), Q = ctx.Q, sel = Q.get('dg_gear') ?? (o.gear === false ? '0' : Array.isArray(o.gear) ? o.gear.join(',') : null);
  if (o.interior) Object.assign(INT, o.interior);
  let GM = null; if (sel !== '0') { try { GM = await import('../props/winter_gear.js'); } catch (e) { GM = null; } }
  const S = SNOW; let K = null; try { K = await TREES.build(ctx); } catch (e) { console.warn('dugout: kit/winter_trees failed: ' + e.message); }
  const allow = sel === 'all' ? null : (sel ? sel.split(',') : GEAR_OK);
  const GEAR = { use: n => !!(GM && typeof GM[n] === 'function' && (!allow || allow.includes(n))),
    make(n, a) { try { const r = GM[n](ctx, a || {}); if (!r || !r.group || !r.group.isObject3D) return null; const bb = new THREE.Box3().setFromObject(r.group), zParam = bb.getSize(V3()); if (!(zParam.y > .02 && zParam.y < 3.2)) return null; return r; } catch (e) { console.warn('dugout: props/winter_gear.' + n + ' failed: ' + e.message); return null; } } };
  const int = buildInterior(ctx, MT, GEAR), ext = buildExterior(ctx, MT, GEAR, S, K, o);
  ctx.scene.add(int.group, ext.group);
  return { int, ext, kit: MT };
}

// ── DEMO ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function demo(ctx) {
  const D = await build(ctx, { backdrop: true }), { int, ext } = D;
  // placeholder figures: capsule + white head (officer 1.86 m + cap, farmer 1.55 m)
  const person = (h, col, hat) => { const g = new THREE.Group(), hr = .28, b = new THREE.Mesh(new THREE.CapsuleGeometry(.2, h - hr * 2 - .4 - .42, 6, 14), new THREE.MeshStandardMaterial({ color: col, roughness: .9 })); b.position.y = .42 + (h - hr * 2 - .42) / 2;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(hr, 22, 16), new THREE.MeshStandardMaterial({ color: '#f2f0ee', roughness: .8 })); hd.position.y = h - hr; g.add(b, hd);
    for (const s of [-1, 1]) { const lg = new THREE.Mesh(cyl(.022, .022, .44, 6), new THREE.MeshStandardMaterial({ color: '#1b1a1f' })); lg.position.set(s * .09, .22, 0); g.add(lg); }
    if (hat) { const ht = new THREE.Mesh(cyl(.27, .3, .17, 20), new THREE.MeshStandardMaterial({ color: hat, roughness: 1 })); ht.position.y = h - .06; g.add(ht); }
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); ctx.scene.add(g); return g; };
  const off = person(1.86, '#7f858b', '#77777a'), far = person(1.55, '#2f4770', '#8d9096');
  const V = [{ in: 1, cam: 'two', people: 1 }, { in: 1, cam: 'table' }, { in: 1, cam: 'stove' }, { in: 0, cam: 'main', st: 'winter_day', people: 1 }, { in: 0, cam: 'main', st: 'winter_gold', people: 1 }, { in: 1, cam: 'two', lamp: 0, people: 1 },
    { in: 1, cam: 'wide', people: 1 }, { in: 0, cam: 'front', st: 'winter_day' }, { in: 0, cam: 'side', st: 'winter_gold' }, { in: 1, cam: 'window' }];
  // the cut walls of an interior view are applied in onView; the camera comes from the set's own cameras
  const view = v => { const c = v.in ? int.cams[v.cam] : ext.cams[v.cam]; return { ...v, pos: c[0], look: c[1], fov: c[2], state: v.in ? 'winter_dugout' : v.st, shadow: v.in ? { cx: INT.x, cz: INT.z, half: 7, dist: 110 } : null }; };
  const views = V.map(view), { showcase } = await import('../world/showcase.js');
  const box = new THREE.Box3().setFromObject(ext.local || ext.group);
  const sc = await showcase(ctx, ext.group, { state: 'winter_gold', box, ground: false, figure: false, views,
    onView: (i, v) => { const inn = !!v.in; int.group.visible = inn; ext.group.visible = !inn; off.visible = far.visible = !!v.people; const sp = inn ? int.spots : ext.spots;
      off.position.set(...sp.officer.pos); far.position.set(...sp.farmer.pos); if (inn) { int.setLamp(v.lamp ?? 1); int.setStove(v.lamp ?? 1); int.view(v.cam); } } });
  // sheet = four views of the place (interior two-shot, interior overview, exterior main in gold, exterior side); the strip shows the exterior main view in the pack states
  const sheet = [views[0], views[6], views[4], views[8]];
  for (let i = 0; i < 4; i++) sc.views[i] = { ...sheet[i], people: 0 };   // the stand-in figures only in the before/after views
  for (let i = 4; i < 7; i++) sc.views[i] = { ...views[4], people: 0, state: sc.views[i].state };
  return { ...sc, dugout: D, update(t) { sc.update(t); const v = sc.views[clamp(floor(t + 1e-6), 0, sc.views.length - 1)], inn = !!v.in, sky = sc.sky && sc.sky.sky_winter;
    if (sky && inn) sky.dome.visible = false;   // closed room: no sky through the window panes (as in the source)
    if (inn) { ctx.key = int.key; ctx.setFocus(V3(...int.spots.rifleHand.pos), { range: 2.2, max: v.cam === 'table' ? 5 : 3 }); }
    else { ext.fitShadow(); ctx.key = null; ctx.setFocus(V3(...ext.spots.door.pos), { range: 9, max: 3 }); }
    int.update(t); ext.update(t); } };
}
