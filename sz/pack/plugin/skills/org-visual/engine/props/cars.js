// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/cars.js: passenger cars v2 for a town (cherry three-door hatchback, teal five-door compact, mustard three-door hatchback, cobalt estate), clean stylised 3D.
// car(ctx, kind, { color, parent }) → { group, kind, set({ wheel, lights, brake, steer, win }), anchors: { driver, window: { c, n, w, h }, front, rear }, dims: { L, W, H, wheelR } }
//   kind: 'hatch3' (cherry three-door hatchback, the hero car), 'compact5' (teal five-door compact), 'hatchY' (mustard three-door hatchback), 'estate' (cobalt estate).
//   The van, the city bus, the scooter and the bicycles are in props/road_vehicles.js: same API, and it forwards these four kinds here, so a film imports only road_vehicles.js.
//   color = paint hex (default: the kind's colour from PAL). parent = Object3D the group is added to (default ctx.scene; null = not added).
//   set(): wheel = wheel rotation (rad, = distance driven / wheelR), lights 0–1 (head and tail lamps), brake 0–1 (brake lamps), steer = front wheel angle (rad, + = to the left),
//          win = the driver's window lowered 0–1.
//   anchors (group-local): driver = the driver's head; window = the driver's window opening (c = centre, n = outward normal, w × h in m; for a puppet leaning out see the window
//          uniforms of ctx.puppetMaterial); front / rear = middle of the bumpers at 0.5 m.
// build(ctx, { kind, color, parent }) = car(...). Units and axes: metres; origin = ground under the middle of the car, FRONT = +X, Y up, the driver's (left) side = −Z (traffic on the right).
// Shape: the body is a LOFT of cross-sections (half section from the sill up: hem, side with a shoulder, window band, rounding into the roof, crowned roof). Section rows lie on the features
//   (strip, belt line, bottom and top of the windows, glass edge) and the stations on the pillars and wheel arches, so windows, bumpers and strips are cells of one grid (glass recessed,
//   bumper raised) and sit exactly on the body. Lamps and small parts are projected onto the surface by rays. Geometry is built once per kind (cache) and shared by all copies.
// Meshes: group.children[0] = body paint (M.paint), then trim (vertex colours), glass, the driver's window, head lamps, tail lamps, chrome, tyres and rims (InstancedMesh): 9 draw calls, about 29–35 k triangles.
//   Only the lamp materials are per copy (lights / brake); everything else is shared.
// No maker badges, model names or lettering: plain yellow number plates and a plain round chrome disc on the nose and the tailgate.
// demo: ?m=props/cars (world/showcase.js stage, front = +X, framed tight: fit .78)  t0–3 sheet (hatch3) · t4–6 light strip (yard, grey, moon) · then the cameras of the original model sheet
//   (relative to the car): t7 hatch3 front three-quarter (steer .3) · t8 left side · t9 rear three-quarter (brake) · t10 high rear chase view (brake) · t11 all four in a row (lights on)
//   · t12 the driver's window close-up (window half down) · t13 compact5 rear three-quarter (brake) · t14 estate left side · t15 = t7 in 'town_noon' · t16 = t9 in 'town_gold' (world/states_town.js).
//   Before/after boards render t7–t14 with &st=studio (the studio of the original sheet) and t15–t16 against the original in world light.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { G } = M, PI = Math.PI, sst = M.sst;
// paint colours of the kinds (sRGB hex)
export const PAL = { carRed: '#c2122a', carTeal: '#1f9a9a', carYellow: '#d9a21e', carBlue: '#1f48c8' };

// ── geometry helpers (position + normal + vertex colour) ──
const col = h => new THREE.Color(h);
function clean(g, c) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (c) { const cc = col(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g; }
const merge = list => { const l = list.filter(Boolean).map(g => clean(g)); return l.length ? mergeGeometries(l, false) : null; };
const paintVC = list => { const l = list.filter(e => e && e[0]); return l.length ? mergeGeometries(l.map(([g, c]) => clean(g, c)), false) : null; };
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) => { const S = s == null ? [1, 1, 1] : Array.isArray(s) ? s : [s, s, s];
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...S))); return g; };
const box = (w, h, d, r, x, y, z, rx, ry, rz) => at(G.rbox(w, h, d, r ?? Math.min(.02, w / 3, h / 3, d / 3), 1), x, y, z, rx, ry, rz);
// light tube through points (few segments)
const tubeL = (pts, r, rad = 5, closed = false, k = 1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', .5), Math.max(2, Math.round(pts.length * k)), r, rad, closed);
const cyl = (r1, r2, h, x, y, z, rx = 0, ry = 0, rz = 0, n = 16) => at(new THREE.CylinderGeometry(r1, r2, h, n), x, y, z, rx, ry, rz);
// polyline [[x, y, r], …] with rounded corners (r = length of the rounding along both legs) → function y(x)
function prof(pts) { const P = [[pts[0][0], pts[0][1]]], n = pts.length;
  for (let i = 1; i < n - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], r = b[2] || 0; if (!r) { P.push([b[0], b[1]]); continue; }
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), ta = Math.min(r, la * .5) / la, tc = Math.min(r, lc * .5) / lc;
    const p0 = [b[0] + (a[0] - b[0]) * ta, b[1] + (a[1] - b[1]) * ta], p2 = [b[0] + (c[0] - b[0]) * tc, b[1] + (c[1] - b[1]) * tc];
    for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; P.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]); } }
  P.push([pts[n - 1][0], pts[n - 1][1]]); P.sort((p, q) => p[0] - q[0]);
  return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[P.length - 1][0]) return P[P.length - 1][1];
    let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= x) lo = m; else hi = m; }
    const a = P[lo], b = P[hi]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-9, b[0] - a[0]); }; }

const trimMat = () => M.memo('car2_trim', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: 0, envMapIntensity: .9 }));
const rubber = () => M.memo('car2_rubber', () => new THREE.MeshStandardMaterial({ color: col('#17181a'), roughness: .82, metalness: 0, envMapIntensity: .6 }));
const lampMat = (base, emi) => new THREE.MeshPhysicalMaterial({ color: col(base), roughness: .08, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.8, emissive: col(emi), emissiveIntensity: 0 });
const T = { blk: '#1b1c1f', bump: '#232427', groove: '#0c0c0e', seal: '#101012', seat: '#4d5058', seatL: '#62656d', dash: '#232428', liner: '#33353b', head: '#5a5d64', plate: '#eeb50e', orange: '#f2811a', white: '#dedcd4' };

// ── wheel: tyre with a sidewall (rubber) + steel rim with holes, hub and nuts; wheel axis = Z, outer face toward +Z ──
const wheelCache = new Map();
function wheelGeo(R, tw) { const k = R + '_' + tw; if (wheelCache.has(k)) return wheelCache.get(k);
  const ri = R * .6, h = tw / 2;
  const tire = G.lathe([[ri, -h * .84], [R * .72, -h * .97], [R * .86, -h], [R * .945, -h * .92], [R * .985, -h * .74], [R, -h * .5], [R, h * .5], [R * .985, h * .74], [R * .945, h * .92], [R * .86, h], [R * .72, h * .97], [ri, h * .84], [ri * .97, 0], [ri, -h * .84]], 28);
  const holes = []; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .2; holes.push(at(new THREE.CylinderGeometry(R * .052, R * .052, .008, 8), Math.cos(a) * R * .47, Math.sin(a) * R * .47, h * .55, PI / 2)); }
  const rim = G.lathe([[R * .005, h * .6], [R * .1, h * .6], [R * .135, h * .54], [R * .16, h * .44], [R * .3, h * .42], [R * .36, h * .48], [R * .47, h * .53], [R * .555, h * .47], [R * .58, h * .36], [ri * .99, h * .5], [ri * 1.035, h * .8], [ri * 1.04, h * .87], [ri * 1.0, h * .9], [ri * 1.0, -h * .8], [R * .2, -h * .3], [R * .005, -h * .3]].reverse(), 28);
  const nuts = []; for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .4; nuts.push(at(new THREE.CylinderGeometry(R * .03, R * .03, .03, 6), Math.cos(a) * R * .235, Math.sin(a) * R * .235, h * .43, PI / 2)); }
  const g = { tire: merge([at(tire, 0, 0, 0, PI / 2), ...holes]), rim: merge([at(rim, 0, 0, 0, PI / 2), ...nuts]) }; wheelCache.set(k, g); return g; }

// ── KINDS (m). top = centre profile of the roof [u, y, rounding] from nose to tail; belt = shoulder line (bottom of the windows); drop = crown across the roof, fil = rounding side → top,
//    bow = curvature of the windscreen and rear glass in plan; plan = plan view (af / ar length and nf / nr exponent of the nose and tail rounding, tf / tr taper); win = side windows [x0, x1] (first = front door),
//    ws / rg = windscreen and rear glass [u of the bottom, u of the top]; strip = height of the side strip [y0, y1], strips = its segments; bumpF / bumpR = black bumper; shelf = u from which the rear bumper shelf starts;
//    lf / lr / ind = head, tail and indicator lamps (point on the surface, projection direction for the right side, half axes, ex = squareness); seat = [x of the front seat backs, x of the rear bench], hd = driver's head ──
const SPEC = {
  hatch3: { L: 3.7, W: 1.6, H: 1.43, R: .29, tw: .175, ax: [-1.27, 1.16], ysb: .21, color: PAL.carRed,
    top: [[1.85, .6], [1.795, .725, .04], [1.35, .838, .25], [.74, .925, .06], [.17, 1.385, .18], [-.45, 1.442, .4], [-1.25, 1.395, .2], [-1.61, 1.0, .06], [-1.71, .64, .03], [-1.85, .6]],
    belt: [[1.85, .6], [1.72, .69, .08], [.7, .88, .25], [-.45, .905, .3], [-1.45, .935, .12], [-1.72, .86, .05], [-1.85, .6]],
    drop: [[1.85, .01], [1.75, .035], [.8, .05], [.2, .05], [-1.25, .045], [-1.62, .03], [-1.72, .012], [-1.85, .01]],
    fil: [[1.85, .05], [1.7, .12], [.9, .13], [.55, .075], [-1.2, .07], [-1.5, .08], [-1.7, .04], [-1.85, .03]],
    bow: [[1.85, 0], [1.3, .02], [.74, .1, .2], [.17, .085, .2], [-.6, 0, .2], [-1.25, -.06, .1], [-1.61, -.1, .08], [-1.85, 0]],
    plan: { af: .7, nf: 2.8, ar: .5, nr: 3, tf: .05, tr: .035, xm: -.3 }, tum: .33, c1: .085, e: 3.2, ymid: .56, tuck: .03, flare: .016, p: 2.3,
    strip: [.545, .585], bumpF: 1, bumpR: 1, shelf: -1.705, strips: [[-.84, .73]], win: [[-.42, 9], [-1.16, -.545]], ws: [.69, .25], rg: [-1.585, -1.32],
    doors: [[-.49, .73]], handles: [[-.33, .79]], rep: [.855, .71], ant: -1.1, seat: [-.36, -1.15], hd: [-.2, 1.2],
    lf: { p: [1.75, .665, .55], d: [-1, -.1, -.38], hw: .1, hh: .068, ex: 2.3 }, ind: { p: [1.68, .66, .69], d: [-.72, -.05, -.69], hw: .03, hh: .045 },
    lr: { p: [-1.68, .8, .67], d: [1, 0, -.75], hw: .07, hh: .135, ex: 4 }, plF: .4, plR: .74, grille: [.675, .46, .03], intake: [.29, .7, .05], disc: .712 },
  compact5: { L: 3.85, W: 1.66, H: 1.45, R: .29, tw: .18, ax: [-1.33, 1.19], ysb: .21, color: PAL.carTeal,
    top: [[1.925, .6], [1.875, .715, .04], [1.4, .845, .25], [.83, .95, .06], [.2, 1.4, .14], [-.4, 1.462, .45], [-1.5, 1.385, .12], [-1.8, .95, .07], [-1.885, .66, .05], [-1.925, .6]],
    belt: [[1.925, .6], [1.8, .7, .08], [.8, .905, .25], [-.4, .935, .3], [-1.45, .975, .12], [-1.8, .9, .05], [-1.925, .6]],
    drop: [[1.925, .01], [1.8, .035], [.85, .05], [.2, .05], [-1.5, .045], [-1.8, .03], [-1.9, .012], [-1.925, .01]],
    fil: [[1.925, .05], [1.75, .12], [.95, .12], [.6, .07], [-1.4, .065], [-1.7, .07], [-1.88, .05], [-1.925, .03]],
    bow: [[1.925, 0], [1.4, .02], [.83, .11, .2], [.2, .09, .2], [-.6, 0, .2], [-1.5, -.05, .1], [-1.8, -.085, .08], [-1.925, 0]],
    plan: { af: .78, nf: 2.6, ar: .42, nr: 3.6, tf: .06, tr: .03, xm: -.3 }, tum: .34, c1: .075, e: 3.2, ymid: .58, tuck: .03, flare: .016, p: 2.3,
    strip: [.47, .52], bumpF: 0, bumpR: 0, shelf: null, strips: [[-.92, .78], [1.6, 9], [-9, -1.74]], win: [[-.32, 9], [-1.13, -.42]], ws: [.78, .28], rg: [-1.775, -1.565],
    doors: [[-.37, .8], [-1.14, -.37]], handles: [[-.22, .82], [-.98, .84]], rep: [.9, .72], ant: -1.25, seat: [-.26, -1.2], hd: [-.1, 1.22],
    lf: { p: [1.8, .7, .57], d: [-1, -.12, -.42], hw: .16, hh: .058, ex: 2.6, rot: .2 }, ind: { p: [1.86, .4, .5], d: [-1, 0, -.3], hw: .05, hh: .025, ex: 4 },
    lr: { p: [-1.7, 1.14, .62], d: [1, 0, -.6], hw: .06, hh: .2, ex: 3 }, plF: .36, plR: .4, grille: [.63, .5, .02], intake: [.3, .9, .07], disc: .69 },
  hatchY: { L: 3.75, W: 1.58, H: 1.44, R: .28, tw: .165, ax: [-1.28, 1.17], ysb: .2, color: PAL.carYellow,
    top: [[1.875, .6], [1.83, .73, .03], [1.4, .835, .2], [.84, .92, .05], [.32, 1.395, .1], [-.4, 1.452, .4], [-1.34, 1.4, .1], [-1.66, .97, .05], [-1.74, .64, .03], [-1.875, .6]],
    belt: [[1.875, .6], [1.75, .7, .06], [.8, .88, .2], [-.45, .905, .3], [-1.5, .93, .1], [-1.74, .86, .05], [-1.875, .6]],
    drop: [[1.875, .01], [1.78, .03], [.85, .04], [.3, .04], [-1.34, .038], [-1.66, .025], [-1.75, .012], [-1.875, .01]],
    fil: [[1.875, .04], [1.7, .08], [.95, .085], [.6, .055], [-1.3, .055], [-1.6, .06], [-1.73, .035], [-1.875, .03]],
    bow: [[1.875, 0], [1.4, .015], [.84, .07, .2], [.32, .06, .2], [-.6, 0, .2], [-1.34, -.035, .1], [-1.66, -.06, .08], [-1.875, 0]],
    plan: { af: .55, nf: 3.2, ar: .4, nr: 3.8, tf: .04, tr: .03, xm: -.3 }, tum: .3, c1: .07, e: 4, ymid: .56, tuck: .025, flare: .014, p: 2.6,
    strip: [.5, .555], bumpF: 1, bumpR: 1, shelf: -1.735, strips: [[-.85, .74]], win: [[-.44, 9], [-1.2, -.57]], ws: [.79, .4], rg: [-1.635, -1.4],
    doors: [[-.51, .76]], handles: [[-.35, .8]], rep: [.88, .7], ant: -.9, seat: [-.36, -1.15], hd: [-.2, 1.2],
    lf: { p: [1.79, .665, .52], d: [-1, -.08, -.3], hw: .12, hh: .062, ex: 3.4 }, ind: { p: [1.7, .66, .68], d: [-.6, -.05, -.8], hw: .028, hh: .05, ex: 3 },
    lr: { p: [-1.72, .79, .62], d: [1, 0, -.5], hw: .06, hh: .11, ex: 4 }, plF: .38, plR: .76, grille: [.665, .44, .05], intake: [.28, .6, .05], disc: .715 },
  estate: { L: 4.7, W: 1.72, H: 1.46, R: .31, tw: .2, ax: [-1.36, 1.47], ysb: .21, color: PAL.carBlue,
    top: [[2.35, .6], [2.295, .72, .04], [1.8, .85, .3], [1.07, .95, .06], [.37, 1.4, .14], [-.5, 1.478, .6], [-1.88, 1.415, .12], [-2.21, .99, .06], [-2.3, .66, .04], [-2.35, .6]],
    belt: [[2.35, .6], [2.2, .7, .08], [1.05, .905, .25], [-.4, .935, .3], [-1.9, .965, .12], [-2.24, .9, .05], [-2.35, .6]],
    drop: [[2.35, .01], [2.2, .035], [1.1, .05], [.37, .05], [-1.88, .045], [-2.2, .03], [-2.31, .012], [-2.35, .01]],
    fil: [[2.35, .05], [2.15, .12], [1.2, .12], [.85, .07], [-1.8, .065], [-2.1, .07], [-2.3, .05], [-2.35, .03]],
    bow: [[2.35, 0], [1.8, .02], [1.07, .11, .2], [.37, .09, .2], [-.6, 0, .2], [-1.88, -.04, .1], [-2.21, -.07, .08], [-2.35, 0]],
    plan: { af: .72, nf: 3, ar: .4, nr: 4.2, tf: .05, tr: .03, xm: 0 }, tum: .33, c1: .075, e: 3.4, ymid: .58, tuck: .03, flare: .016, p: 2.4,
    strip: [.5, .55], bumpF: 0, bumpR: 0, shelf: null, strips: [[-.92, 1.03], [1.9, 9], [-9, -1.79]], win: [[-.14, 9], [-1, -.25], [-1.78, -1.1]], ws: [1.02, .45], rg: [-2.185, -1.945],
    doors: [[-.2, 1.02], [-1.06, -.2]], handles: [[-.06, .82], [-.9, .84]], rep: [1.15, .72], ant: -1.6, rails: [.25, -1.8], seat: [-.08, -1.02], hd: [.08, 1.22],
    lf: { p: [2.25, .685, .57], d: [-1, -.1, -.32], hw: .18, hh: .062, ex: 4 }, ind: { p: [2.3, .38, .55], d: [-1, 0, -.3], hw: .06, hh: .025, ex: 4 },
    lr: { p: [-2.27, .86, .68], d: [1, 0, -.45], hw: .13, hh: .085, ex: 4 }, plF: .37, plR: .72, grille: [.685, .6, .09], intake: [.3, 1.0, .07], disc: .685 },
};

// ── shape of a kind: plan and profile functions + section sec(x) ──
const NH = 30, NR = NH * 2 - 1, J = { lip: 0, edge: 1, s0: 5, s1: 6, sh: 13, wb: 14, wt: 19, p2: 23, g1: 24, c: 29 }, FM = [.18, .36, .54, .7, .83, .93, 1], FW = [0, 0, .36, .68, 1, 1];
function makeShape(s) { const xF = s.L / 2, xR = -xF, W2 = s.W / 2, Ra = s.R + .065, P = s.plan;
  const fTop = prof(s.top), fBelt = prof(s.belt), fDrop = prof(s.drop), fFil = prof(s.fil), fBow = prof(s.bow);
  const planZ = x => { let k = 1; const df = (x - (xF - P.af)) / P.af, dr = ((xR + P.ar) - x) / P.ar;
    if (df > 0) k *= Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, df), P.nf)), 1 / P.nf);
    if (dr > 0) k *= Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, dr), P.nr)), 1 / P.nr);
    const t = x > P.xm ? (x - P.xm) / (xF - P.xm) : (P.xm - x) / (P.xm - xR); return (W2 - (x > P.xm ? P.tf : P.tr) * t * t) * k; };
  const yLow = x => { let y = s.ysb; for (const a of s.ax) { const d = Math.abs(x - a) / Ra; if (d < 1) y = Math.max(y, s.ysb + (s.R + Ra - s.ysb) * Math.pow(1 - Math.pow(d, 2.3), 1 / 2.3)); } return y; };
  const flare = (x, y) => { let f = 0; for (const a of s.ax) { const d = Math.max(0, Math.hypot(x - a, y - s.R) - Ra); f = Math.max(f, Math.exp(-d * d / .0045)); } return f * s.flare; };
  const uOf = xs => { let u = xs; for (let k = 0; k < 40; k++) u = xs + fBow(u); return u; }, xOf = u => u - fBow(u);
  const lf = xF - (s.ax[1] + Ra + .02), lr = (s.ax[0] - Ra - .02) - xR;
  // bumper profile: the bottom tucks under, the top steps back slightly (x moves toward the middle of the car, only at the ends)
  const rake = (x, y) => { const lo = y < .34 ? ((.34 - y) / (.34 - s.ysb)) ** 2 * .06 : 0, hi = sst(.5, .62, y) * .015; return (lo + hi) * (sst(xR + lr, xR, x) - sst(xF - lf, xF, x)); };
  // section in the plane x = xs: rows [x, y, z] of the half (z ≥ 0) from the hem under the edge to the middle of the roof
  function sec(xs) { const u = uOf(xs), zs = planZ(xs), kz = Math.min(1, zs / (W2 * .55)), yT = fTop(u), dr = fDrop(u) * kz, a = fFil(u) * kz, az = a, ay = a * .8, B = fBow(u);
    const yP2 = yT - dr, yfs = yP2 - ay, yl = Math.min(yLow(xs), yfs - .004), ysh = Math.max(Math.min(fBelt(xs), yP2 - ay * .3), s.ysb + .2), ym = Math.min(s.ymid, ysh - .08);
    const c1 = s.c1 * kz, tk = s.tuck * kz, tm = s.tum * kz, e = s.e;
    const zB = y => y <= ym ? zs - tk * ((ym - y) / (ym - s.ysb)) ** 2 : y <= ysh ? zs - c1 * ((y - ym) / (ysh - ym)) ** e : zs - c1 - tm * (y - ysh);
    const sOf = y => y <= ym ? 0 : y <= ysh ? c1 * e * ((y - ym) / (ysh - ym)) ** (e - 1) / (ysh - ym) : tm;
    const zOf = y => Math.max(0, zB(y) + flare(xs, y) * kz), cl = y => Math.min(Math.max(y, yl), yfs), R = [], row = y => { R.push([xs + rake(xs, y), y, zOf(y)]); };
    R.push([xs + rake(xs, yl), yl - .012, Math.max(0, zOf(yl) - .04 * kz)]); row(yl);
    for (const y of [.3, .38, .46, s.strip[0], s.strip[1]]) row(cl(y));
    for (const f of FM) row(cl(s.strip[1] + (ysh - s.strip[1]) * f));
    const wb = cl(ysh + .022), wt = yfs, ch = Math.min(.04, (wt - wb) / 4);
    FW.forEach((f, k) => row(wb + (wt - wb) * f + (k === 1 ? ch : k === 4 ? -ch : 0)));
    // rounding from the side into the roof (Bezier: P0 on the side, P2 on the roof edge)
    const z0 = zOf(yfs), s0 = sOf(yfs), st = Math.min(1, dr * s.p / Math.max(.05, z0 - s0 * ay - az)), yc = yP2 - st * az, zc = z0 - s0 * (yc - yfs), zP2 = Math.max(0, zc - az);
    for (const t of [.25, .5, .75, 1]) { const v = 1 - t, y = v * v * yfs + 2 * v * t * yc + t * t * yP2; R.push([xs + rake(xs, y), y, Math.max(0, v * v * z0 + 2 * v * t * zc + t * t * zP2)]); }
    const zq = Math.max(zP2, .1), q1 = Math.max(.82, 1 - .03 / zq), q2 = Math.max(.72, q1 - .045 / zq);
    for (const q of [q1, q2, .64, .43, .22, 0]) { const y = yT - dr * q ** s.p; R.push([u - B * q * q + rake(xs, y), y, zP2 * q]); }
    return { R, u, zs, yT, yP2, yfs, ysh, wb, wt, zP2, zOf, sOf, B, dr }; }
  return { xF, xR, W2, Ra, planZ, yLow, uOf, xOf, sec, fTop, fBow }; }

// ── body grid: stations (front to back) × girth; normals area-weighted and welded by position ──
function buildGrid(s) { const sh = makeShape(s), P = s.plan, st = [], add = (x, p) => { if (x < sh.xF - 1e-6 && x > sh.xR + 1e-6) st.push({ x, p }); };
  st.push({ x: sh.xF, p: 9 }, { x: sh.xR, p: 9 });
  for (const f of [.3, .45, .62, .78, .9, .97]) { add(sh.xF - P.af * (1 - (1 - f ** P.nf) ** (1 / P.nf)), 3); add(sh.xR + P.ar * (1 - (1 - f ** P.nr) ** (1 / P.nr)), 3); }
  for (const a of s.ax) { for (let k = 0; k <= 10; k++) add(a + sh.Ra * Math.cos(k * PI / 10), 8); add(a + sh.Ra * .99, 7); add(a - sh.Ra * .99, 7); }
  for (const [a, b] of s.win) for (const x of [a, a + .04, b - .04, b]) add(x, 6);
  for (const [a, b] of s.strips) { add(a, 6); add(b, 6); }
  for (const [a, b] of [s.ws, s.rg]) { const d = Math.abs(a - b) > .3 ? .045 : .03, sg = Math.sign(b - a); for (const u of [a, a + sg * d, b - sg * d, b]) add(sh.xOf(u), 6); }
  if (s.shelf != null) add(sh.xOf(s.shelf), 6);
  for (const [u, , r] of s.top) for (const d of r ? [-r, -r / 2, 0, r / 2, r] : [0]) add(sh.xOf(u + d * .8), 2);
  st.sort((a, b) => b.x - a.x); const X = [];
  for (const q of st) { const l = X.length - 1; if (l >= 0 && X[l].x - q.x < (q.p >= 6 && X[l].p >= 6 ? .003 : .012)) { if (q.p > X[l].p) X[l] = q; } else X.push(q); }
  const XS = [X[0].x]; for (let i = 1; i < X.length; i++) { const a = X[i - 1].x, b = X[i].x, n = Math.ceil((a - b) / .1); for (let k = 1; k <= n; k++) XS.push(a + (b - a) * k / n); }
  const NS = XS.length, S = XS.map(x => sh.sec(x)), V = new Float32Array(NS * NR * 3), N = new Float32Array(NS * NR * 3), jOf = r => r < NH ? r : NR - 1 - r;
  for (let i = 0; i < NS; i++) for (let r = 0; r < NR; r++) { const p = S[i].R[jOf(r)], o = (i * NR + r) * 3; V[o] = p[0]; V[o + 1] = p[1]; V[o + 2] = r < NH ? p[2] : -p[2]; }
  // normals from the surface function (finite differences along the length and around the girth): smooth reflections independent of mesh density. The hem under the edge is its own smoothing group (crisp sill and arch edge).
  const NA = new Float32Array(NS * NR * 3), h = .002, ds = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 0; i < NS; i++) { const R = S[i].R, Rp = sh.sec(Math.min(sh.xF, XS[i] + h)).R, Rm = sh.sec(Math.max(sh.xR, XS[i] - h)).R;
    for (let j = 0; j < NH; j++) { let a = j, b = j; if (j === 0) b = 1; else { while (b < NH - 1 && ds(R[b], R[j]) < 1e-6) b++; while (a > 1 && ds(R[a], R[j]) < 1e-6) a--; }
      const pa = R[a], pb = ds(R[b], R[j]) < 1e-6 ? [pa[0], pa[1], -pa[2]] : R[b], rx = pb[0] - pa[0], ry = pb[1] - pa[1], rz = pb[2] - pa[2], tx = Rp[j][0] - Rm[j][0], ty = Rp[j][1] - Rm[j][1], tz = Rp[j][2] - Rm[j][2];
      const nx = ty * rz - tz * ry, ny = tz * rx - tx * rz, nz = tx * ry - ty * rx, l = Math.hypot(nx, ny, nz), o1 = (i * NR + j) * 3, o2 = (i * NR + NR - 1 - j) * 3; if (l < 1e-12) continue;
      NA[o1] = nx / l; NA[o1 + 1] = ny / l; NA[o1 + 2] = nz / l; NA[o2] = nx / l; NA[o2 + 1] = ny / l; NA[o2 + 2] = -nz / l; } }
  return { s, sh, XS, S, NS, V, N, NA, jOf }; }
const vtx = (g, v, off = 0) => { const o = v * 3; return [g.V[o] + g.N[o] * off, g.V[o + 1] + g.N[o + 1] * off, g.V[o + 2] + g.N[o + 2] * off]; };
// cell triangles [a, b, c, type, area, station, row] (outward winding) + normals. Types: 0 paint, 1 bumper, 2 strip, 3 windscreen, 4 rear glass, 5 driver's window, 6+ side windows.
// A glass cell in a window corner is split along its diagonal (cut corner = rounded window).
function buildTris(g, typeOf) { const { NS, V, N } = g, tris = [], nc = NR - 1, CT = new Int8Array((NS - 1) * nc);
  for (let i = 0; i < NS - 1; i++) for (let r = 0; r < nc; r++) CT[i * nc + r] = typeOf(i, r);
  const ct = (i, r) => i < 0 || r < 0 || i >= NS - 1 || r >= nc ? -1 : CT[i * nc + r];
  for (let i = 0; i < NS - 1; i++) for (let r = 0; r < nc; r++) { const a = i * NR + r, b = a + NR, c = b + 1, d = a + 1, t = ct(i, r), j = Math.min(g.jOf(r), g.jOf(r + 1));
    if (t >= 3) { const Lp = [a, d, c, b], nb = [[ct(i - 1, r), ct(i, r - 1)], [ct(i - 1, r), ct(i, r + 1)], [ct(i + 1, r), ct(i, r + 1)], [ct(i + 1, r), ct(i, r - 1)]], cut = [];
      nb.forEach((q, k) => { if (q[0] !== t && q[1] !== t) cut.push(k); });
      if (cut.length === 1) { const k = cut[0]; tris.push([Lp[(k + 3) % 4], Lp[k], Lp[(k + 1) % 4], 0, 0, i, j], [Lp[(k + 1) % 4], Lp[(k + 2) % 4], Lp[(k + 3) % 4], t, 0, i, j]); continue; } }
    tris.push([a, d, c, t, 0, i, j], [a, c, b, t, 0, i, j]); }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), acc = new Map(), key = v => Math.round(V[v * 3] * 2e4) + '_' + Math.round(V[v * 3 + 1] * 2e4) + '_' + Math.round(V[v * 3 + 2] * 2e4);
  for (const t of tris) { A.fromArray(V, t[0] * 3); B.fromArray(V, t[1] * 3).sub(A); C.fromArray(V, t[2] * 3).sub(A); B.cross(C); t[4] = B.length();
    for (let k = 0; k < 3; k++) { const kk = key(t[k]); let n = acc.get(kk); if (!n) acc.set(kk, n = [0, 0, 0]); n[0] += B.x; n[1] += B.y; n[2] += B.z; } }
  for (let v = 0; v < NS * NR; v++) { const n = acc.get(key(v)), l = Math.hypot(n[0], n[1], n[2]) || 1; N[v * 3] = n[0] / l; N[v * 3 + 1] = n[1] / l; N[v * 3 + 2] = n[2] / l;
    const o = v * 3, ax = g.NA[o], ay = g.NA[o + 1], az = g.NA[o + 2], d = ax * N[o] + ay * N[o + 1] + az * N[o + 2]; if (ax || ay || az) { const k = d < 0 ? -1 : 1; N[o] = ax * k; N[o + 1] = ay * k; N[o + 2] = az * k; } }
  return tris; }
// geometry from triangles (offset along the normal; rev = reversed winding for the inner side)
function triGeo(g, list, off = 0, rev = false) { const pos = [], nor = [], k = rev ? -1 : 1;
  for (const t of list) { if (t[4] < 1e-9) continue; for (const q of rev ? [0, 2, 1] : [0, 1, 2]) { const v = t[q]; pos.push(...vtx(g, v, off)); nor.push(g.N[v * 3] * k, g.N[v * 3 + 1] * k, g.N[v * 3 + 2] * k); } }
  if (!pos.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return geo; }
// quads [a, b, c, d] → geometry with flat normals
function quadGeo(quads) { const pos = []; for (const q of quads) if (q) { const [a, b, c, d] = q; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  if (!pos.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); return geo; }
// strip along a curve on the surface (points + surface normals), width w
function ribbon(pts, nrm, w) { const pos = [], nor = [], n = pts.length, Lf = [], Rt = []; if (n < 2) return null;
  for (let k = 0; k < n; k++) { const t = pts[Math.min(n - 1, k + 1)].clone().sub(pts[Math.max(0, k - 1)]), sd = nrm[k].clone().cross(t).setLength(w / 2); Lf.push(pts[k].clone().add(sd)); Rt.push(pts[k].clone().sub(sd)); }
  for (let k = 0; k < n - 1; k++) for (const [p, nn] of [[Lf[k], nrm[k]], [Rt[k], nrm[k]], [Rt[k + 1], nrm[k + 1]], [Lf[k], nrm[k]], [Rt[k + 1], nrm[k + 1]], [Lf[k + 1], nrm[k + 1]]]) { pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return geo; }

// ── geometry of a kind (once per kind, copies share it) ──
const carCache = new Map(), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function carGeo(kind) { if (carCache.has(kind)) return carCache.get(kind);
  const s = SPEC[kind], g = buildGrid(s), { sh, XS, S, NS } = g, U = S.map(q => q.u), band = S.map(q => q.wt - q.wb), W2 = s.W / 2, Ra = sh.Ra, xF = sh.xF, xR = sh.xR, NV = NS * NR;
  const inR = (a, b, lo, hi) => Math.min(a, b) >= lo - .004 && Math.max(a, b) <= hi + .004;
  // 1) cell types of the grid
  const typeOf = (i, r) => { const j = Math.min(g.jOf(r), g.jOf(r + 1)), left = r >= NH - 1, xa = XS[i], xb = XS[i + 1], ua = U[i], ub = U[i + 1];
    if (j >= J.wb && j < J.wt && Math.min(band[i], band[i + 1]) >= .055) for (let k = 0; k < s.win.length; k++) if (inR(xa, xb, s.win[k][0], s.win[k][1])) return k === 0 && left ? 5 : 6 + k;
    if (j >= J.g1) { if (inR(ua, ub, s.ws[1], s.ws[0])) return 3; if (inR(ua, ub, s.rg[0], s.rg[1])) return 4; }
    if (s.shelf != null && ua <= s.shelf + .002 && j >= J.s1) return 1;
    if (j < J.s1 && ((s.bumpF && xb >= s.ax[1]) || (s.bumpR && xa <= s.ax[0]))) return 1;
    if (j === J.s0) for (const [a, b] of s.strips) if (inR(xa, xb, a, b)) return 2;
    return 0; };
  const tris = buildTris(g, typeOf), by = f => tris.filter(t => f(t[3])), em = new Map(), ek = (a, b) => a < b ? a * NV + b : b * NV + a;
  tris.forEach((t, ti) => { for (let k = 0; k < 3; k++) { const key = ek(t[k], t[(k + 1) % 3]); let e = em.get(key); if (!e) em.set(key, e = []); e.push(ti); } });
  // region borders: edges [a, b, third vertex] of triangles of type pred() whose neighbour has another type
  const border = pred => { const out = []; tris.forEach((t, ti) => { if (!pred(t[3])) return; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], o = em.get(ek(a, b)).find(x => x !== ti);
    if (o != null && !pred(tris[o][3]) && Math.hypot(g.V[a * 3] - g.V[b * 3], g.V[a * 3 + 1] - g.V[b * 3 + 1], g.V[a * 3 + 2] - g.V[b * 3 + 2]) > 1e-5) out.push([a, b, t[(k + 2) % 3]]); } }); return out; };
  const wall = (ed, p, q) => quadGeo(ed.map(([a, b]) => [vtx(g, a, p), vtx(g, a, q), vtx(g, b, q), vtx(g, b, p)]));
  const seal = (ed, lv, w) => quadGeo(ed.map(([a, b, c]) => { const pa = V3(...vtx(g, a, lv)), pb = V3(...vtx(g, b, lv)), d = V3(...vtx(g, c, lv)).sub(pa), e = pb.clone().sub(pa); d.addScaledVector(e, -d.dot(e) / e.lengthSq());
    if (d.lengthSq() < 1e-12) return null; d.setLength(w); return [pa.toArray(), pb.toArray(), pb.clone().add(d).toArray(), pa.clone().add(d).toArray()]; }));
  const P = [triGeo(g, by(t => t === 0))], TR = [], GL = [], CH = [], LF = [], LR = [];
  // 2) bumpers and strips (raised cells + side wall), glass (recessed) with a black seal and reveal
  TR.push([triGeo(g, by(t => t === 1), .01), T.bump], [wall(border(t => t === 1), .01, 0), T.bump], [triGeo(g, by(t => t === 2), .011), T.blk], [wall(border(t => t === 2), .011, 0), T.blk]);
  GL.push(triGeo(g, by(t => t >= 3 && t !== 5), -.008)); const DW = triGeo(g, by(t => t === 5), -.008), bd = border(t => t >= 3);
  TR.push([wall(bd, -.03, 0), T.seal], [seal(bd, -.003, .017), T.seal]);
  // 3) inner side of the body (lining) from the dashboard back
  const xfw = sh.xOf(s.ws[0]) + .1, lin = tris.filter(t => t[3] < 3 && XS[t[5]] <= xfw && t[6] >= J.edge);
  TR.push([triGeo(g, lin.filter(t => t[6] < J.wt), -.03, true), T.liner], [triGeo(g, lin.filter(t => t[6] >= J.wt), -.03, true), T.head]);
  // 4) ray onto the body surface (front faces only) → { p, n, t }
  const HT = tris.filter(t => t[4] > 1e-9), Vv = g.V, Nn = g.N;
  const hit = (o, d) => { let bt = 1e9, res = null; const [ox, oy, oz] = o, [dx, dy, dz] = d;
    for (const t of HT) { const a = t[0] * 3, b = t[1] * 3, c = t[2] * 3, e1x = Vv[b] - Vv[a], e1y = Vv[b + 1] - Vv[a + 1], e1z = Vv[b + 2] - Vv[a + 2], e2x = Vv[c] - Vv[a], e2y = Vv[c + 1] - Vv[a + 1], e2z = Vv[c + 2] - Vv[a + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det < 1e-12) continue;
      const tx = ox - Vv[a], ty = oy - Vv[a + 1], tz = oz - Vv[a + 2], uu = (tx * px + ty * py + tz * pz) / det; if (uu < -1e-6 || uu > 1 + 1e-6) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, vv = (dx * qx + dy * qy + dz * qz) / det; if (vv < -1e-6 || uu + vv > 1 + 1e-6) continue;
      const tt = (e2x * qx + e2y * qy + e2z * qz) / det; if (tt > 0 && tt < bt) { bt = tt; res = { i: [a, b, c], w: [1 - uu - vv, uu, vv] }; } }
    if (!res) return null; const n = V3(0, 0, 0); res.i.forEach((a, k) => { n.x += Nn[a] * res.w[k]; n.y += Nn[a + 1] * res.w[k]; n.z += Nn[a + 2] * res.w[k]; });
    return { p: V3(ox + dx * bt, oy + dy * bt, oz + dz * bt), n: n.normalize(), t: bt }; };
  // decal on the surface: superellipse (half axes hw × hh, ex = squareness) projected along dir around the point aim; bulge = lens convexity
  const decal = (aim, dir, hw, hh, { ex = 2, lift = .004, bulge = .01, rings = 4, segs = 24, rot = 0 } = {}) => {
    const d = V3(...dir).normalize(), a1 = V3(0, 1, 0).cross(d).normalize(), a2 = d.clone().cross(a1), o = V3(...aim).addScaledVector(d, -1.5), h0 = hit(o.toArray(), d.toArray()); if (!h0) return null;
    const pts = [h0.p.clone().addScaledVector(h0.n, lift).addScaledVector(d, -bulge)], ring = [], cr = Math.cos(rot), sr = Math.sin(rot), idx = [];
    for (let k = 1; k <= rings; k++) for (let m = 0; m < segs; m++) { const th = m / segs * PI * 2, c = Math.cos(th), sn = Math.sin(th), rr = (Math.abs(c) ** ex + Math.abs(sn) ** ex) ** (-1 / ex) * k / rings, a = hw * rr * c, b = hh * rr * sn;
      const q = o.clone().addScaledVector(a1, a * cr - b * sr).addScaledVector(a2, a * sr + b * cr), h = hit(q.toArray(), d.toArray()), p = h ? h.p.addScaledVector(h.n, lift) : q.addScaledVector(d, h0.t);
      p.addScaledVector(d, -bulge * (1 - (k / rings) ** 2)); pts.push(p); if (k === rings) ring.push(p.toArray()); }
    for (let m = 0; m < segs; m++) idx.push(0, 1 + (m + 1) % segs, 1 + m);
    for (let k = 1; k < rings; k++) for (let m = 0; m < segs; m++) { const a = 1 + (k - 1) * segs + m, b = 1 + (k - 1) * segs + (m + 1) % segs; idx.push(a, b, b + segs, a, b + segs, a + segs); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => p.toArray()), 3)); geo.setIndex(idx); geo.computeVertexNormals(); return { geo, ring, c: h0 }; };
  // part stuck onto the surface: +X axis of the geometry → normal
  const stick = (geo, h, lift = 0) => { if (!h) return null; geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), h.n)); geo.translate(h.p.x + h.n.x * lift, h.p.y + h.n.y * lift, h.p.z + h.n.z * lift); return geo; };
  const mz = (v, sd) => [v[0], v[1], v[2] * sd];
  // 5) lamps: head lamps (lens + chrome ring), indicators, tail lamps
  for (const sd of [1, -1]) { const f = s.lf, r = s.lr, q = s.ind;
    const a = decal(mz(f.p, sd), mz(f.d, sd), f.hw, f.hh, { ex: f.ex, bulge: .014, rot: (f.rot || 0) * sd, rings: 5, segs: 28 }); if (a) { LF.push(a.geo); CH.push(tubeL(a.ring, .0065, 5, true)); }
    const b = decal(mz(r.p, sd), mz(r.d, sd), r.hw, r.hh, { ex: r.ex, bulge: .008 }); if (b) { LR.push(b.geo); TR.push([tubeL(b.ring, .005, 4, true), T.blk]); }
    const c = q && decal(mz(q.p, sd), mz(q.d, sd), q.hw, q.hh, { ex: q.ex || 2, bulge: .005, rings: 2, segs: 16 }); if (c) TR.push([c.geo, T.orange]);
    if (s.rep) { const qq = sh.sec(s.rep[0]); TR.push([box(.05, .026, .012, .005, s.rep[0], s.rep[1], sd * (qq.zOf(s.rep[1]) + .003)), T.orange]); } }
  // 6) number plates, grille, intake, plain chrome disc (no mark), exhaust
  const hF = y => hit([xF + 1, y, 0], [-1, 0, 0]), hR = y => hit([xR - 1, y, 0], [1, 0, 0]), bl = (on) => on ? .012 : .002;
  TR.push([stick(box(.014, .112, .5, .004), hF(s.plF), bl(s.bumpF) + .005), T.plate], [stick(box(.014, .112, .5, .004), hR(s.plR), bl(s.plR < s.strip[1] && s.bumpR) + .005), T.plate]);
  if (s.grille) TR.push([stick(box(.012, s.grille[2], s.grille[1], .005), hF(s.grille[0]), .001), T.groove]);
  if (s.intake) TR.push([stick(box(.012, s.intake[2], s.intake[1], .005), hF(s.intake[0]), bl(s.bumpF)), T.groove]);
  if (s.disc) { CH.push(stick(cyl(.03, .03, .01, 0, 0, 0, 0, 0, PI / 2, 14), hF(s.disc), .004), stick(cyl(.03, .03, .01, 0, 0, 0, 0, 0, PI / 2, 14), hR(s.plR + .17), .004)); }
  CH.push(cyl(.024, .024, .16, xR + .1, s.ysb - .01, -.4, 0, 0, PI / 2, 10));
  // 7) lines along the grid: bonnet, gutter under the windscreen, tailgate; wipers, aerial, roof rails
  const iOfU = u => { let b = 0; for (let i = 1; i < NS; i++) if (Math.abs(U[i] - u) < Math.abs(U[b] - u)) b = i; return b; };
  const gline = (ids, lv, w, c) => { const pts = [], nrm = []; for (const v of ids) { const p = V3(...vtx(g, v, lv)); if (pts.length && pts[pts.length - 1].distanceTo(p) < 1e-4) continue; pts.push(p); nrm.push(V3(g.N[v * 3], g.N[v * 3 + 1], g.N[v * 3 + 2])); } TR.push([ribbon(pts, nrm, w), c]); };
  const acr = (i, r0, r1) => { const o = []; for (let r = r0; r <= r1; r++) o.push(i * NR + r); return o; }, alo = (r, i0, i1) => { const o = []; for (let i = i0; i <= i1; i++) o.push(i * NR + r); return o; };
  const rL = J.p2, rRt = NR - 1 - J.p2, iH = iOfU(s.top[1][0] - .03), iC = iOfU(s.ws[0] + .035), iRf = iOfU(s.rg[1] + .07), iB = iOfU(s.shelf != null ? s.shelf + .012 : s.top[s.top.length - 2][0] + .01);
  gline(acr(iH, rL, rRt), .003, .008, T.groove); gline(alo(rL, iH, iC), .003, .008, T.groove); gline(alo(rRt, iH, iC), .003, .008, T.groove); gline(acr(iC, rL + 1, rRt - 1), .003, .026, T.groove);
  gline(acr(iRf, rL, rRt), .003, .008, T.groove); gline(alo(rL, iRf, iB), .003, .008, T.groove); gline(alo(rRt, iRf, iB), .003, .008, T.groove); if (s.shelf == null) gline(acr(iB, rL, rRt), .003, .008, T.groove);
  const tubeOn = (ids, lv, r) => tubeL(ids.map(v => vtx(g, v, lv)), r, 5, false, 2), iW = iOfU(s.ws[0] - .06), iW0 = iOfU(s.ws[0] + .02), iRW = iOfU(s.rg[0] + .045);
  TR.push([tubeOn(acr(iW, J.c - 3, J.c), .014, .008), T.blk], [tubeOn(acr(iW, J.c + 1, J.c + 4), .014, .008), T.blk], [tubeOn([iW0 * NR + J.c - 1, iW * NR + J.c - 2], .012, .005), T.blk], [tubeOn([iW0 * NR + J.c + 3, iW * NR + J.c + 2], .012, .005), T.blk]);
  TR.push([tubeOn(acr(iRW, J.c, J.c + 3), .014, .007), T.blk], [stick(cyl(.016, .02, .02, 0, 0, 0, 0, 0, PI / 2, 8), hR(sh.fTop(U[iRW]) - .012), .004), T.blk]);
  { const v = iOfU(s.ant) * NR + J.c, p = vtx(g, v), th = .55; TR.push([cyl(.004, .006, .42, p[0] - .21 * Math.sin(th), p[1] + .21 * Math.cos(th), 0, 0, 0, th, 6), T.blk], [cyl(.016, .022, .03, p[0], p[1] + .008, 0, 0, 0, 0, 10), T.blk]); }
  if (s.rails) for (const r of [J.g1, NR - 1 - J.g1]) { const i0 = iOfU(s.rails[0]), i1 = iOfU(s.rails[1]), ids = alo(r, i0, i1).filter((v, k, l) => k % 3 === 0 || k === l.length - 1); CH.push(tubeL(ids.map(v => vtx(g, v, .05)), .013, 6, false, 1.5));
    for (const i of [i0, Math.round((i0 + i1) / 2), i1]) { const p = vtx(g, i * NR + r, .024); CH.push(box(.08, .05, .028, .01, p[0], p[1], p[2])); } }
  // 8) sides: door gaps, handles, mirrors
  const sideLine = (xy, w, c) => { for (const sd of [1, -1]) { const pts = [], nrm = []; for (const [x, y] of xy) { const q = sh.sec(x), yy = Math.max(y, q.R[1][1] + .02); pts.push(V3(x, yy, sd * (q.zOf(yy) + .003))); nrm.push(V3(0, q.sOf(yy), sd).normalize()); } TR.push([ribbon(pts, nrm, w), c]); } };
  const seg = (x0, y0, x1, y1) => { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .04)), o = []; for (let k = 0; k <= n; k++) o.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); return o; };
  const yRk = s.ysb + .055, xr0 = s.ax[0] + Ra + .03, xr1 = s.ax[1] - Ra - .03;
  for (const [x0, x1] of s.doors) { for (const x of [x0, x1]) sideLine(seg(x, Math.max(yRk, sh.yLow(x) + .03), x, sh.sec(x).ysh + .015), .008, T.groove); sideLine(seg(Math.max(x0, xr0), yRk, Math.min(x1, xr1), yRk), .008, T.groove); }
  for (const [x, y] of s.handles) for (const sd of [1, -1]) TR.push([box(.115, .028, .024, .01, x, y, sd * (sh.sec(x).zOf(y) + .006)), T.blk]);
  { const xm = sh.xOf(s.ws[0]) - .13, q = sh.sec(xm), ym = q.ysh + .075, zm = q.zOf(q.ysh);
    for (const sd of [1, -1]) { P.push(at(G.rbox(.1, .125, .19, .046, 3), xm, ym, sd * (zm + .1), 0, -sd * .12, 0)); TR.push([box(.07, .05, .1, .015, xm + .012, ym - .022, sd * (zm + .02)), T.blk]); CH.push(box(.006, .092, .148, .003, xm - .051, ym, sd * (zm + .103), 0, -sd * .12, 0)); } }
  // 9) wheel housings (double-sided), underbody and floor
  const zw = W2 - s.tw / 2 - .03, zi = zw - s.tw / 2 - .06, wq = [], fl = [], dbl = q => [q, [q[0], q[3], q[2], q[1]]];
  for (const ax of s.ax) for (const sd of [1, -1]) { const n = 16, aR = Ra + .012, bR = s.R + Ra - s.ysb + .012, zn = sd * zi, arc = [];
    for (let k = 0; k <= n; k++) { const f = PI * k / n, c = Math.cos(f), x = ax + aR * Math.sign(c) * Math.abs(c) ** (2 / 2.3), xc = Math.min(ax + Ra * .97, Math.max(ax - Ra * .97, x)); arc.push([x, s.ysb + .004 + bR * Math.sin(f) ** (2 / 2.3), sd * (sh.sec(xc).R[0][2] - .004)]); }
    for (let k = 0; k < n; k++) { const a = arc[k], b = arc[k + 1]; wq.push(...dbl([a, b, [b[0], b[1], zn], [a[0], a[1], zn]]), ...dbl([[ax, s.R, zn], [a[0], a[1], zn], [b[0], b[1], zn], [ax, s.R - .001, zn]])); } }
  const zfl = x => { let z = sh.planZ(x) - .065; for (const a of s.ax) if (Math.abs(x - a) < Ra + .03) z = Math.min(z, zi); return Math.max(.02, z); };
  const plate = (x0, x1, y, up) => { const n = Math.ceil((x0 - x1) / .09); for (let k = 0; k < n; k++) { const xa = x0 + (x1 - x0) * k / n, xb = x0 + (x1 - x0) * (k + 1) / n, za = zfl(xa), zb = zfl(xb), q = [[xa, y, -za], [xa, y, za], [xb, y, zb], [xb, y, -zb]]; fl.push(up ? [q[0], q[3], q[2], q[1]] : q); } };
  plate(xF - .16, xR + .16, s.ysb + .02, false); plate(xfw, xR + .12, s.ysb + .06, true);
  TR.push([quadGeo(wq), '#0d0d0f'], [quadGeo(fl), '#131417']);
  // 10) interior: seats with head rests, rear bench, dashboard, steering wheel, parcel shelf, rear-view mirror
  const zd = -(W2 - .03) * .48, [xb, xr] = s.seat, bx = (w, h, d, r, ...p) => at(G.rbox(w, h, d, r, 1), ...p), qs = sh.sec(xb), wIn = 2 * (qs.zOf(qs.ysh) - .06);
  for (const z of [zd, -zd]) TR.push([bx(.5, .14, .47, .05, xb + .25, .4, z), T.seatL], [bx(.13, .62, .46, .05, xb - .05, .74, z, 0, 0, .2), T.seatL], [bx(.1, .19, .25, .04, xb - .14, 1.15, z), T.seat], [bx(.05, .1, .03, .01, xb - .125, 1.05, z), T.blk]);
  TR.push([bx(.48, .14, wIn - .16, .05, xr + .26, .42, 0), T.seatL], [bx(.12, .56, wIn - .16, .05, xr, .76, 0, 0, 0, .18), T.seatL]);
  for (const z of [-.3, .3]) TR.push([bx(.09, .16, .22, .035, xr - .09, 1.1, z), T.seat]);
  { const xc = sh.xOf(s.ws[0]), qc = sh.sec(xc - .15), yd = qc.ysh - .14, wd = 2 * (qc.zOf(qc.ysh) - .1), xw = xb + .46, yw = yd + .12;
    TR.push([bx(.4, .24, wd, .08, xc - .15, yd, 0), T.dash], [bx(.2, .08, .34, .035, xc - .24, yd + .14, zd), T.dash], [cyl(.02, .028, .26, xw + .117, yw - .057, zd, 0, 0, PI / 2 - .45, 8), T.blk]);
    const swg = new THREE.TorusGeometry(.175, .017, 6, 24); swg.rotateY(-PI / 2); swg.rotateZ(-.45); swg.translate(xw, yw, zd); TR.push([swg, T.blk]);
    const xs0 = xr - .13, xs1 = sh.xOf(s.rg[0]) + .02; TR.push([bx(xs0 - xs1, .025, wIn - .22, .01, (xs0 + xs1) / 2, sh.sec(xs0).ysh - .03, 0), T.dash], [bx(.025, .05, .2, .01, s.ws[1] - .01, sh.fTop(s.ws[1]) - .1, 0), T.blk]); }
  // 11) anchors of the driver's window and its lowering axis
  const Sd = sh.sec(s.hd[0]), yM = (Sd.wb + Sd.wt) / 2; let xa = s.win[0][0], xe = xa; for (let x = xa; x < xF; x += .02) { const q = sh.sec(x); if (q.wt < yM || q.wt - q.wb < .055) break; xe = x; }
  let py = Sd.wb, pz = Sd.zOf(Sd.wb); for (let x = xa; x <= xe + .3; x += .05) { const q = sh.sec(x); if (q.wt - q.wb < .055) break; py = Math.min(py, q.wb); pz = Math.max(pz, q.zOf(q.wb)); }
  const piv = [0, py - .004, -pz], tilt = Math.atan(s.tum); if (DW) { DW.translate(-piv[0], -piv[1], -piv[2]); DW.rotateX(-tilt); }
  const win = { c: V3((xa + xe) / 2, yM, -(Sd.zOf(yM) - .008)), n: V3(0, s.tum, -1).normalize(), w: xe - xa, h: Sd.wt - Sd.wb };
  const out = { s, paint: merge(P), trim: paintVC(TR), glass: merge(GL), dwin: DW, piv, tilt, lf: merge(LF), lr: merge(LR), chrome: merge(CH), wh: wheelGeo(s.R, s.tw), win, zd, zw };
  carCache.set(kind, out); return out; }

// car: one copy of a kind (own lamp materials, everything else shared). Child order: paint, trim, glass, driver's window, head lamps, tail lamps, chrome, tyres, rims.
export function car(ctx, kind = 'hatch3', { color, parent } = {}) {
  if (!SPEC[kind]) throw new Error(`props/cars.js: unknown kind '${kind}' (passenger kinds: ${Object.keys(SPEC).join(', ')}; van, bus, scooter: props/road_vehicles.js)`);
  const C = carGeo(kind), s = C.s, group = new THREE.Group(); group.name = 'car_' + kind;
  group.add(G.mesh(C.paint, M.paint(color || s.color)), G.mesh(C.trim, trimMat()));
  const gl = M.glass(ctx), glass = G.mesh(C.glass, gl), dwin = G.mesh(C.dwin, gl, ...C.piv, C.tilt); glass.castShadow = dwin.castShadow = false; group.add(glass, dwin);
  const lfm = lampMat('#e9e7e0', '#fff0d8'), lrm = lampMat('#8e0d10', '#ff1206'); group.add(G.mesh(C.lf, lfm), G.mesh(C.lr, lrm), G.mesh(C.chrome, M.steel(.22)));
  const tire = new THREE.InstancedMesh(C.wh.tire, rubber(), 4), rim = new THREE.InstancedMesh(C.wh.rim, M.steel(.3), 4);
  for (const m of [tire, rim]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
  const zw = C.zw, WH = [[s.ax[1], zw, 1], [s.ax[1], -zw, 1], [s.ax[0], zw, 0], [s.ax[0], -zw, 0]];
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  function set({ wheel = 0, lights = 0, brake = 0, steer = 0, win = 0 } = {}) {
    WH.forEach(([x, z, fr], i) => { const left = z < 0; q.setFromAxisAngle(Y, (fr ? steer : 0) + (left ? PI : 0)).multiply(q2.setFromAxisAngle(Z, left ? wheel : -wheel));
      mx.compose(p.set(x, s.R, z), q, one); tire.setMatrixAt(i, mx); rim.setMatrixAt(i, mx); });
    tire.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true;
    lfm.emissiveIntensity = lights * 7; lrm.emissiveIntensity = lights * .6 + brake * 2.2;
    dwin.scale.y = Math.max(.002, 1 - Math.min(1, Math.max(0, win))); }
  set(); (parent === undefined ? ctx.scene : parent)?.add(group);
  return { group, set, kind, dims: { L: s.L, W: s.W, H: s.H, wheelR: s.R },
    anchors: { driver: new THREE.Vector3(s.hd[0], s.hd[1] - .09, C.zd), window: { c: C.win.c.clone(), n: C.win.n.clone(), w: C.win.w, h: C.win.h }, front: new THREE.Vector3(s.L / 2, .5, 0), rear: new THREE.Vector3(-s.L / 2, .5, 0) } }; }

export async function build(ctx, { kind = 'hatch3', color, parent } = {}) { return car(ctx, kind, { color, parent }); }

// ── demo: ?m=props/cars on the sheet stage (world/showcase.js); views listed in the header ──
// The views after the strip reproduce the original model sheet exactly: the cars stand turned by π (front toward −X) and the cameras are the sheet's own. In the studio (&st=studio)
// they also match the studio of that sheet (a fair before/after; the sheet angles are untouched): no hemisphere fill, the AO radius of its cove.
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'); await import('../world/states_town.js');
  const K = ['hatch3', 'hatchY', 'compact5', 'estate'], cars = K.map(k => car(ctx, k)), [hero, , c5, est] = cars, dh = [-.788, .616];
  for (const c of cars) c.group.visible = c === hero;
  let S = null;
  const sheetLight = () => { if (S && ctx.state() === 'studio') { S.hemi.intensity = 0; ctx.post.P.aoRad = .48; } };   // the original sheet's studio: no fill, AO of its size-3 cove
  // only = cars shown in a view (at the origin, turned by π), st = set() of that view
  const only = (list, st = {}) => () => { sheetLight(); for (const c of cars) { c.group.visible = list.includes(c); c.group.rotation.y = PI; c.set({ wheel: .4, ...st }); } };
  const row = () => { sheetLight(); cars.forEach((c, k) => { const m = (1.5 - k) * 3.3 - 1.2; c.group.position.set(dh[0] * m, 0, dh[1] * m); c.group.rotation.y = PI; c.group.visible = true; c.set({ wheel: .4, lights: 1 }); }); };
  const V = (pos, look, fov, set, state) => ({ pos, look, fov, set, ...(state ? { state } : {}) });
  const views = [
    V([-6.9, 1.7, 7.3], [0, .62, 0], 40, only([hero], { steer: .3 })), V([0, 1, 10.6], [0, .72, 0], 40, only([hero])),
    V([6.9, 1.8, 7.3], [0, .65, 0], 40, only([hero], { brake: 1 })), V([3.9, 2.3, .8], [-.3, .75, 0], 50, only([hero], { brake: 1 })),
    V([-10.2, 8.9, 8], [0, .5, 0], 38, row), V([.75, 1.28, 3.3], [.05, 1.05, .3], 44, only([hero], { win: .55 })),
    V([6.9, 1.8, 7], [0, .68, 0], 40, only([c5], { brake: 1 })), V([0, 1, 13.4], [0, .72, 0], 40, only([est])),
    V([-6.9, 1.7, 7.3], [0, .62, 0], 40, only([hero], { steer: .3 }), 'town_noon'), V([6.9, 1.8, 7.3], [0, .65, 0], 40, only([hero], { brake: 1 }), 'town_gold')];
  S = await showcase(ctx, hero.group, { front: 'x', fit: .78, views,
    onView: () => { for (const c of cars) { c.group.position.set(0, 0, 0); c.group.rotation.y = 0; c.group.visible = c === hero; c.set({ wheel: .4 }); } } });
  return S;
}
