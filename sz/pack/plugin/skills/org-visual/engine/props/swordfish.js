// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/swordfish.js: hero Swordfish Mk I biplane torpedo bomber (three crew in one long open cockpit, fabric-covered folding wings, nine-cylinder radial engine in a ring
// cowling, 18-inch torpedo under the belly), modelled entirely in code (no imported meshes). Shape measured from a general-arrangement drawing (side, plan and front views).
// Realistic proportions (DIMS), PBR materials from kit/mat.js with baked fabric (rib tapes, stitch knots, sag between ribs), panel seams with rivets, procedural camouflage.
// Units: metres. Local frame: nose +X, up +Y, starboard (right wing) +Z. Origin = the ground under the centre of gravity in FLIGHT attitude (fuselage axis level, main wheels on y = 0).
//   On the ground (three-point stance): park(group, { pos, yaw }) sets rotation.order 'YZX', rotation.z = PARK.pitch and position.y += PARK.y → both main wheels and the tail wheel on y = 0.
//   In flight: place(group, { pos, yaw, pitch, roll }) (rotation order YZX as everywhere in this module: yaw about Y, pitch about Z (+ = nose up), roll about X (+ = starboard wing down)).
// build(ctx, { state, lod, seed }) → { group, set(o), anchors, parts: { prop, torp, hinges, flap }, state, lod }   (the group is NOT added to the scene)
//   state 'war'   (default) service finish: two-tone dark sea-grey camouflage on the upper surfaces, light grey sides and undersides, roundels and fin flash, oil streaks
//                 behind the engine and the exhaust, worn leading edges, the rear gun folded on the fuselage spine, torpedo shown
//         'build' the plane under construction in a workshop: cream doped fabric that glows in back light (ribs and spars show through), nose panels in primer,
//                 no torpedo, no gun; the starboard lower wing tip is unfinished (z 5.30–6.60: bare ribs with lightening holes, box spars, cross bracing, tubular tip bow,
//                 a hemmed fabric edge with a row of big slanted stitches and a loose fabric flap), plus a second featured wire with a turnbuckle in the last bay
//   lod   0 full detail (war ≈ 136 k triangles / 39 draw calls, build ≈ 187 k / 44) · 1 same silhouette and finish, ≈ 8 k triangles (planes in a row on a deck, distance)
//   seed  camouflage pattern
// set({ t, prop, twang, twang2, turn2, flutter, torp, elevator, rudder, aileron, wireK }): a pure function of its arguments (fields not passed keep their last value)
//   t        time in s (propeller, wire vibration, fabric flutter)
//   prop     0 stopped · up to 0.92 visible blades turning with t · above 0.6 a translucent disc fades in (its material is per instance, it turns slowly with t) · 1 disc only
//   twang    0–1 vibration of the featured wire (starboard front landing wire; its turnbuckle moves with it) · twang2 0–1 the same for the second featured wire (build)
//   turn2    rotation of the second turnbuckle's barrel about the wire (radians; a cross hole and two dark pits make the turning visible)
//   flutter  0–1 the loose fabric flap of the unfinished tip flutters (build) · torp shows the torpedo (default: true in war, false in build)
//   elevator + = elevators down · rudder + = trailing edge to starboard · aileron + = starboard ailerons up (radians, about 0–0.35)
//   wireK    multiplies the thickness of all rigging wires (2–3 when the plane is far away, so the wires do not vanish)
// torpedo(ctx) → { group }: a separate 18-inch torpedo (nose +X, origin at its centre), for the drop and the run through the water.
// DIMS: real dimensions (span 13.87, lower span 13.2, length 10.90, height on the ground 3.77, prop radius 1.72, track 3.10, torpedo 4.95 × 0.457 …). PARK = { pitch, y } of the stance.
// Anchors (local, flight attitude, THREE.Vector3): cockpit (middle of the pilot's cockpit rim) · leanR / leanL (a crew member leaning out to starboard / port) · scarf (behind the pilot's head)
//   prop (hub) · engine · torp (torpedo centre) · wheelR / wheelL (main wheel centres) · tail (bottom of the tail wheel) · strutFlag (top of the starboard outer front strut)
//   buckle (turnbuckle of the featured wire, by the foot of the starboard outer strut) · tip (hemmed fabric edge of the unfinished tip, 20 % chord) · buckle2 / buckle2Dir (second
//   turnbuckle: centre and unit direction of its wire). Crew room: from 0.45 m below `cockpit` up to y ≈ 3.30 a 0.7 m wide figure clears the upper wing (starts at y ≈ 3.5).
// Materials: fabric, fuselage fabric and nose metal share one shader that blends the top-down camouflage with the light lower colour by the surface normal (war), or lets back light
//   through the fabric (build: warm glow, ribs under their tapes stay darker). Bare aluminium and the wing cavity get a neutral bounce light and a desaturated environment, so they never
//   turn sky blue in shade (the scene environment alone lights shaded metal blue). Wires are one InstancedMesh; the featured wires are rebuilt by set() when they vibrate.
// demo(ctx): the asset sheet on world/showcase.js (front = +X); every view is listed above demo() at the end of the file.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ── dimensions (m), measured from the drawing ──────────────────────────────────────────────────────────────────────────
const HUBX = 2.78, THR = 2.21, PROP_R = 1.72;                                       // propeller plane, engine axis height, propeller radius (diameter 3.44)
const RING = { x0: 1.93, x1: 2.55, r: .715 };                                       // ring cowling around the engine
const UW = { half: 6.935, y: 3.62, c: 2.35, le: .92, sw: .062, dih: .040, fold: 1.24, tip: 1.3, f: .14 };   // upper wing: 3.6° sweep, 2.3° dihedral outboard of the fold hinge
const LW = { half: 6.60, y: 1.70, c: 1.95, le: .39, sw: 0, dih: .019, fold: 0, tip: 1.1, f: .12, root: .46 }; // lower wing: no sweep, 1.1° dihedral
const INC = .044;                                                                   // wing incidence 2.5°
const ST = { zi: 1.24, zoU: 4.70, zoL: 4.45, fs: .22, rs: .68 };                    // struts: inner (at the fold hinge), outer upper / lower; spars as a fraction of the chord
const GEAR = { x: .61, r: .40, z: 1.55, w: .17 }, TW = { x: -6.61, y: 1.58, r: .12 };  // main wheels (track 3.10), tail wheel (1.46 above the ground in flight attitude)
const TORP = { x: -.22, y: 1.19, len: 4.95, r: .2285, pitch: -.035 };                 // torpedo: length 4.95, diameter 0.457, nose 2° down
const COCK = { x0: -.55, x1: -2.95 }, HINGE_R = -7.0, HINGE_E = -7.08;               // long cockpit for three · rudder and elevator hinge lines
const RIB = .254, OPEN = 5.30;                                                      // rib spacing from the fold hinge at 1.24 · end of the fabric on the starboard lower wing (build)
const FUS = [[2.06, 2.80, 1.61, .535], [1.93, 2.83, 1.58, .55], [1.45, 2.96, 1.54, .565], [.94, 3.02, 1.52, .57], [.2, 3.02, 1.51, .57], [-.55, 2.96, 1.52, .565],
  [-1.4, 2.91, 1.53, .56], [-2.2, 2.90, 1.58, .54], [-2.95, 2.89, 1.63, .515], [-3.6, 2.86, 1.68, .47], [-4.33, 2.81, 1.72, .405], [-5.5, 2.74, 1.80, .285],
  [-6.08, 2.70, 1.84, .23], [-6.67, 2.65, 1.88, .165], [-7.02, 2.62, 1.92, .07]];   // fuselage stations: [x, top, bottom, half width]
const NT = 2.3, NB = 3.6;                                                           // fuselage section: round back, flatter belly (superellipse exponents)

const PARK = (() => { const f = th => { const s = Math.sin(th), c = Math.cos(th); return [GEAR.x * s + GEAR.r * c - GEAR.r, TW.x * s + TW.y * c - TW.r]; };
  let a = 0, b = .5; for (let i = 0; i < 50; i++) { const m = (a + b) / 2, r = f(m); if (r[1] > r[0]) a = m; else b = m; }
  const th = (a + b) / 2; return { pitch: +th.toFixed(4), y: +(-f(th)[0]).toFixed(4) }; })();
export { PARK };
export const DIMS = { span: 13.87, spanLower: 13.2, len: 10.90, hgt: 3.77, hgtFlight: 3.99, propR: PROP_R, track: 3.10, wheelR: GEAR.r, gap: 1.92,
  chord: UW.c, chordLower: LW.c, sweep: 3.6, torpL: TORP.len, torpD: 2 * TORP.r, noseX: 2.98, tailX: -7.92 };
// pose helpers: place() for flight (pitch and roll free), park() for the three-point stance on a ground at pos[1]
export const place = (obj, p) => { obj.rotation.order = 'YZX'; obj.position.set(...p.pos); obj.rotation.set(p.roll || 0, p.yaw || 0, p.pitch || 0); return obj; };
export const park = (obj, p = {}) => { place(obj, { pos: p.pos || [0, 0, 0], yaw: p.yaw || 0, pitch: PARK.pitch }); obj.position.y += PARK.y; return obj; };

// ── geometry helpers ───────────────────────────────────────────────────────────────────────────────────────────────────
const prep = g => { if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.tc) g.setAttribute('tc', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(.5), 1));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'tc') g.deleteAttribute(k);
  g.morphAttributes = {}; return g; };
const merge = list => { const l = list.filter(Boolean).map(prep); return l.length ? mergeGeometries(l, false) : null; };
const tf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
function grid(P, uvF, skip = null, tcF = null) { const ni = P.length, nk = P[0].length, pos = new Float32Array(ni * nk * 3), uv = new Float32Array(ni * nk * 2), idx = [], tc = tcF ? new Float32Array(ni * nk) : null;
  for (let i = 0; i < ni; i++) for (let k = 0; k < nk; k++) { const p = P[i][k], o = i * nk + k; pos[o * 3] = p[0]; pos[o * 3 + 1] = p[1]; pos[o * 3 + 2] = p[2]; const w = uvF(p, i, k); uv[o * 2] = w[0]; uv[o * 2 + 1] = w[1]; if (tc) tc[o] = tcF(p, i, k); }
  for (let i = 0; i < ni - 1; i++) for (let k = 0; k < nk - 1; k++) { if (skip && skip(i, k)) continue; const a = i * nk + k, b = a + 1, c = a + nk, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); if (tc) g.setAttribute('tc', new THREE.BufferAttribute(tc, 1)); g.computeVertexNormals(); return g; }
const flipG = g => { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); return g; };
function orient(g, dir) { const p = g.attributes.position, ix = g.index.array, a = V(), b = V(), c = V(); let s = 0;
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]).sub(a); c.fromBufferAttribute(p, ix[i + 2]).sub(a); s += b.cross(c).dot(dir); }
  return s < 0 ? flipG(g) : g; }
function capG(loop, dir, uvF) { const n = loop.length, c = [0, 0, 0]; for (const p of loop) { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }
  const pos = [...c], uv = [...uvF(c)], idx = []; for (const p of loop) { pos.push(p[0], p[1], p[2]); uv.push(...uvF(p)); } for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + (i + 1) % n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return orient(g, dir); }
const mirrorZ = g0 => { const g = g0.clone(); g.scale(1, 1, -1); return flipG(g); };
// solid of revolution about X from a profile [[r, x], …] (list the profile from back to front → normals point out)
const latheX = (pr, seg = 32) => G.lathe(pr.map(([r, x]) => [r, x]), seg).rotateZ(-PI / 2);
const latheY = (pr, seg = 24) => G.lathe(pr, seg);
// rod and streamlined strut (teardrop section, chord along the flight direction X) between two points
function rod(a, b, r, seg = 8) { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(...a); return g; }
function strut(a, b, w, t, seg = 12) { const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(); d.normalize();
  const g = new THREE.CylinderGeometry(1, 1, len, seg, 1, false), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setX(i, x * (x > 0 ? w * .4 : w * .6)); p.setZ(i, z * t / 2); }
  g.deleteAttribute('normal'); g.computeVertexNormals(); g.translate(0, len / 2, 0);
  const xd = V(1, 0, 0).addScaledVector(d, -d.x); if (xd.lengthSq() < 1e-6) xd.set(0, 0, 1); xd.normalize(); const zd = xd.clone().cross(d);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(xd, d, zd).setPosition(A)); return g; }

// ── wing section (NACA thickness, incidence, camber) and surfaces ──────────────────────────────────────────────────────
const thk = t => 5 * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t * t * t - .1036 * t * t * t * t);
const cmb = t => t < .4 ? (.8 * t - t * t) / .16 : (.2 + .8 * t - t * t) / .36;
// planform: z → { le, c } (rounded tip: chord follows an ellipse, meeting at fraction f behind the leading edge; semicircular cut-out over the pilot in the upper centre section)
function plan(W, z, upper) { const az = Math.abs(z); let le = W.le - (upper && az > W.fold ? W.sw * (az - W.fold) : 0), c = W.c;
  const z0 = W.half - W.tip; if (az > z0) { const u = Math.min(1, (az - z0) / W.tip), cc = Math.max(.02, c * Math.sqrt(Math.max(0, 1 - u * u))); le -= W.f * (c - cc); c = cc; }
  if (upper && az < .62) c -= .83 * Math.sqrt(1 - (az / .62) ** 2);
  return { le, c }; }
const wy = (W, z) => W.y + W.dih * Math.max(0, Math.abs(z) - W.fold);
const sta = (W, z, upper) => ({ z, ...plan(W, z, upper), y: wy(W, z) });
// point of the section: s = { le, c, y } (y = chord line at 30 %), t 0 leading … 1 trailing edge
const foilY = (s, t, tau, cam, inc) => s.y - Math.tan(inc) * (t - .3) * s.c + cam * cmb(t) * s.c;
const foil = (s, t, up, tau = .11, cam = .03, inc = INC, off = 0) => { const h = (tau * thk(t) * .5 * s.c + off) * (up ? 1 : -1); return [s.le - t * s.c, foilY(s, t, tau, cam, inc) + h, s.z]; };
// spanwise stations: even, denser in the rounded tip
function zs(W, z0, z1, step = .25, nTip = 10) { const zt = W.half - W.tip, out = [], a = z0, b = Math.min(z1, zt);
  if (b > a) { const n = Math.max(1, Math.ceil((b - a) / step)); for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n); }
  if (z1 > zt + 1e-6) { const s = Math.max(z0, zt), u0 = (s - zt) / W.tip, u1 = (z1 - zt) / W.tip; if (!out.length) out.push(s); for (let i = 1; i <= nTip; i++) out.push(zt + (u0 + (u1 - u0) * Math.sin(PI / 2 * i / nTip)) * W.tip); }
  return out; }
// stations aligned to the rib grid (6 per bay), plus two just before the very tip
function zsA(W, z0, z1, step = RIB / 6) { const out = [z0], k0 = Math.ceil((z0 - 1.24) / step + 1e-6), k1 = Math.floor((z1 - 1.24) / step - 1e-6);
  for (let k = k0; k <= k1; k++) out.push(1.24 + k * step);
  if (Math.abs(z1) >= W.half - 1e-6) for (const d of [.014, .005]) if (z1 - d > out[out.length - 1] + .002) out.push(z1 - d);
  out.push(z1); return out; }
// surface with a section: st = [{ z, le, c, y, t0?, t1? }]; upper and lower skin, the cut face (hinge) and the trailing edge, optional end caps
function surf(st, o = {}) { const { nC = 14, tau = .11, cam = .03, inc = INC, t0 = 0, t1 = 1, caps = [0, 0], vz = 1.24, off = 0, only = null, uvF = null, scal = false } = o;
  const T = (s, k) => { const a = s.t0 ?? t0, b = s.t1 ?? t1; return a + (b - a) * (1 - Math.cos(PI * k / nC)) / 2; };
  const uv = uvF || (p => [-p[0], Math.abs(p[2]) - vz]);
  // taut doped fabric: a slight sag between the ribs (every RIB from the hinge at 1.24) and a scalloped trailing edge
  const pt = (s, t, up) => { const p = foil(s, t, up, tau, cam, inc, off); if (scal) { const f = (((Math.abs(s.z) - 1.24) / RIB) % 1 + 1) % 1, sb = Math.sin(PI * f);
      if (t > .7) p[0] += .013 * sb * ((t - .7) / .3) ** 2; p[1] += (up ? -1 : 1) * .0035 * sb * sst(.06, .2, t) * (1 - sst(.85, 1, t)); } return p; };
  const U = st.map(s => Array.from({ length: nC + 1 }, (_, k) => pt(s, T(s, k), true))), D = st.map(s => Array.from({ length: nC + 1 }, (_, k) => pt(s, T(s, k), false)));
  const tcF = (p, i, k) => T(st[i], k), tcE = e => (p, i) => T(st[i], e);
  if (only === 'up') return orient(grid(U, uv, null, tcF), V(0, 1, 0)); if (only === 'down') return orient(grid(D, uv, null, tcF), V(0, -1, 0));
  const parts = [orient(grid(U, uv, null, tcF), V(0, 1, 0)), orient(grid(D, uv, null, tcF), V(0, -1, 0))];
  if ((st[0].t0 ?? t0) > .001) parts.push(orient(grid(st.map((s, i) => [D[i][0], U[i][0]]), uv, null, tcE(0)), V(1, 0, 0)));
  parts.push(orient(grid(st.map((s, i) => [U[i][nC], D[i][nC]]), uv, null, tcE(nC)), V(-1, 0, 0)));
  const dz = Math.sign(st[st.length - 1].z - st[0].z) || 1, loop = i => [...U[i], ...D[i].slice().reverse()];
  if (caps[0]) parts.push(capG(loop(0), V(0, 0, -dz), uv)); if (caps[1]) parts.push(capG(loop(st.length - 1), V(0, 0, dz), uv));
  return merge(parts); }

// ── fuselage (superellipse between the stations, smooth interpolation) ─────────────────────────────────────────────────
function sec(x) { const n = FUS.length; let i = 0; while (i < n - 2 && x < FUS[i + 1][0]) i++;
  const a = FUS[i], b = FUS[i + 1], p = FUS[Math.max(0, i - 1)], q = FUS[Math.min(n - 1, i + 2)], u = clamp((a[0] - x) / (a[0] - b[0])), u2 = u * u, u3 = u2 * u, dx = b[0] - a[0];
  const h = k => { const m0 = (b[k] - p[k]) / ((b[0] - p[0]) || 1) * dx, m1 = (q[k] - a[k]) / ((q[0] - a[0]) || 1) * dx; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * m1; };
  return [h(1), h(2), h(3)]; }
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function secPt(x, th, k = 1, dk = 0) { const [yt, yb, hw] = sec(x), yc = (yt + yb) / 2, hh = (yt - yb) / 2 * k + dk, s = Math.sin(th), c = Math.cos(th), e = 2 / (s > 0 ? NT : NB);
  return [x, yc + hh * spow(s, e), (hw * k + dk) * spow(c, e)]; }
const TH0 = PI / 4, TH1 = 3 * PI / 4;                                                // cockpit opening edge (section angle 45°–135°)
function fusXs(x0, x1, step) { const xs = [x0]; const keys = FUS.map(f => f[0]).concat([COCK.x0, COCK.x1]).filter(x => x < x0 - 1e-4 && x > x1 + 1e-4).sort((a, b) => b - a);
  for (const kx of [...keys, x1]) { const last = xs[xs.length - 1], n = Math.max(1, Math.ceil((last - kx) / step)); for (let i = 1; i <= n; i++) xs.push(last + (kx - last) * i / n); } return xs; }
function loft(x0, x1, { nA = 48, k = 1, dk = 0, step = .2, hole = true } = {}) { const xs = fusXs(x0, x1, step), th = j => -PI / 2 + 2 * PI * j / nA;
  const P = xs.map(x => Array.from({ length: nA + 1 }, (_, j) => secPt(x, th(j), k, dk)));
  const arc = P.map(r => { const a = [0]; for (let j = 1; j < r.length; j++) a.push(a[j - 1] + Math.hypot(r[j][1] - r[j - 1][1], r[j][2] - r[j - 1][2])); return a; });
  const skip = hole ? (i, j) => { const xa = xs[i], xb = xs[i + 1], ta = th(j), tb = th(j + 1); return xa <= COCK.x0 + 1e-4 && xb >= COCK.x1 - 1e-4 && ta >= TH0 - 1e-4 && tb <= TH1 + 1e-4; } : null;
  return grid(P.map(r => r.map(p => [p[0], p[1], p[2]])), (p, i, j) => [-p[0], arc[i][j]], skip); }

// ── materials and textures ─────────────────────────────────────────────────────────────────────────────────────────────
const _tx = {}; const once = (k, f) => _tx[k] || (_tx[k] = f());
const rgb = M.rgb, mixc = M.mixc, mul = M.mul;
// wing fabric: tile 0.6 m (u, along the chord) × RIB (v): pinked tape over each rib, stitch knots, sag between ribs, weave
const fabTex = build => once('fab' + build, () => M.bake(512, (u, v) => {
  const dv = Math.min(v, 1 - v) * RIB, saw = Math.abs(((u * .6 / .012) % 1) - .5) * .004, tape = 1 - sst(.014 + saw, .017 + saw, dv);
  const su = ((u * .6 / .05) % 1) - .5, knot = tape * (1 - sst(.002, .0055, Math.hypot(su * .05, dv * .9)));
  const wv = .5 + .5 * Math.sin(u * PI * 2 * 160) * Math.sin(v * PI * 2 * 68), n = M.hash2(Math.floor(u * 97), Math.floor(v * 41));
  const h = .5 - .12 * Math.sin(PI * v) + .12 * tape + .1 * knot + .004 * wv;
  let c = build ? mul(rgb('#f2eada'), .97 + .03 * n) : mul([1, 1, 1], .955 + .045 * n);
  if (build) { c = mixc(c, mul(c, .95), tape * .8); c = mixc(c, rgb('#7d6a4c'), knot * .8); } else c = mixc(c, mul(c, .96), tape);
  return [...c, h, .8 - .14 * tape]; }, { rep: [1 / .6, 1 / RIB], rough: true, strength: 3.2 }));
// fuselage fabric: lengthwise stringers every 11 cm, frames every 60 cm
const fusTex = build => once('fus' + build, () => M.bake(256, (u, v) => {
  const dv = Math.min(v, 1 - v) * .11, du = Math.min(u, 1 - u) * .6, ridge = 1 - sst(.003, .011, dv), frame = 1 - sst(.006, .02, du), n = M.hash2(Math.floor(u * 31), Math.floor(v * 7));
  const h = .5 - .12 * Math.sin(PI * v) + .2 * ridge + .06 * frame;
  const c = build ? mul(rgb('#efe6d2'), .97 + .03 * n - .04 * ridge) : mul([1, 1, 1], .96 + .04 * n);
  return [...c, h, .78]; }, { rep: [1 / .6, 1 / .11], rough: true, strength: 2.2 }));
// metal panels of the front fuselage: tile 1.2 m, panel seams with rivets, quick-release fasteners
const metTex = build => once('met' + build, () => M.bake(512, (u, v) => {
  const mu = u * 1.2, mv = v * 1.2, su = Math.min(mu % .6, .6 - mu % .6), sv = Math.min(mv, 1.2 - mv), seam = Math.min(su, sv), groove = 1 - sst(.0015, .004, seam);
  const ru = ((mu + .02) / .045) % 1, rv = ((mv + .02) / .045) % 1, rivU = (1 - sst(.008, .016, Math.abs(sv - .014))) * (1 - sst(.12, .3, Math.abs(ru - .5))), rivV = (1 - sst(.008, .016, Math.abs(su - .014))) * (1 - sst(.12, .3, Math.abs(rv - .5)));
  const pid = M.hash2(Math.floor(mu / .6), mv > .6 ? 1 : 0), n = M.hash2(Math.floor(u * 53), Math.floor(v * 53));
  const base = build ? rgb('#cdd0c3') : [1, 1, 1], c = mul(base, (.965 + .05 * pid) * (.985 + .015 * n) * (1 - .25 * groove));
  return [...c, .5 - .3 * groove + .14 * Math.max(rivU, rivV), .5 + .1 * pid]; }, { rep: [1 / 1.2, 1 / 1.2], rough: true, strength: 2.6 }));
// camouflage of the upper surfaces: two dark grey-greens (extra dark sea grey + dark slate grey), projected from above onto a 17 × 17 m square
const camoTex = seed => once('camo' + seed, () => { const n = 512, a = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; a[y * n + x] = M.pn(u, v, 3, seed) + .3 * M.pn(u, v, 6, seed + 3); }
  const med = Float32Array.from(a).sort()[n * n >> 1], A = rgb('#3d464d'), B = rgb('#4c5a4b');
  return M.bake(n, (u, v) => { const k = sst(-.003, .003, a[Math.min(n - 1, Math.floor(v * n)) * n + Math.min(n - 1, Math.floor(u * n))] - med); const fd = .92 + .16 * M.pn(u, v, 9, seed + 9); return [...mixc(mul(mixc(A, B, k), fd), [.46, .48, .46], .1), .5, .6]; }, { strength: 0 }).map; });
const CAMO = 17;
// oil behind the engine and the exhaust (front fuselage): streaks running aft, more on the belly and on the starboard side behind the exhaust pipe
const oilAt = (x, y, z) => { if (x > 1.97 || x < -2.6) return 0; const th = Math.atan2(y - 2.2, z), base = Math.exp(-(1.97 - x) / .85), low = sst(2.75, 1.7, y);
  const st = .5 + .5 * Math.sin(th * 23 + 1.3 * Math.sin(th * 7)); let w = .5 * base * (.3 + .7 * low) * (.35 + .65 * st * st * st);
  if (x < 1.25 && z > .15) w += .55 * Math.exp(-(1.25 - x) / 1.4) * Math.exp(-((y - 1.5) ** 2 + ((z - .5) * 1.3) ** 2) / .03);
  return Math.min(.75, w); };
// attribute cam = (u, v of the top-down camouflage, top/side mask from the normal: upper surfaces dark, sides and belly light grey; w: > 0 oil, < 0 worn paint on the leading edge)
function camAttr(g, lo = .08, hi = .25, wave = 0, kind = '') { const p = g.attributes.position, n = g.attributes.normal, tc = g.attributes.tc, a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); a[i * 4] = x / CAMO + .5; a[i * 4 + 1] = z / CAMO + .5; a[i * 4 + 2] = sst(lo, hi, n.getY(i) + wave * Math.sin(1.7 * x + .5));
    let w = 0; if (kind === 'met') w = oilAt(x, y, z); else if (kind === 'fab' && tc) w = -(1 - sst(0, .05, tc.getX(i))) * (.3 + .7 * M.vnoise(z * 5, x * 3)) * .65;
    a[i * 4 + 3] = w; }
  g.setAttribute('cam', new THREE.BufferAttribute(a, 4)); return g; }
function camoShader(m, tex, low) { m.onBeforeCompile = sh => { sh.uniforms.uCamo = { value: tex }; sh.uniforms.uLow = { value: C(low) }; sh.uniforms.uWear = { value: C('#c3c6c1') };
    sh.vertexShader = 'attribute vec4 cam;\nvarying vec4 vCam;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCam = cam;');
    sh.fragmentShader = 'uniform sampler2D uCamo; uniform vec3 uLow, uWear; varying vec4 vCam;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 cb = mix(uLow, texture2D(uCamo, vCam.xy).rgb, clamp(vCam.z, 0., 1.)); cb = mix(cb, uWear, clamp(-vCam.w, 0., 1.)); cb *= mix(vec3(1.), vec3(.34, .31, .27), clamp(vCam.w, 0., 1.)); diffuseColor.rgb *= cb;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= 1. - .4 * clamp(vCam.w, 0., 1.);'); };
  m.customProgramCacheKey = () => 'sfCamo2' + low; return m; }
// fabric in back light: the sun behind the surface shines through the fabric (warmer), the ribs under their tapes stay darker
function transShader(m, k, inner = 0, both = 0) { m.onBeforeCompile = sh => { sh.uniforms.uTrans = { value: k }; sh.uniforms.uInner = { value: inner }; sh.uniforms.uBoth = { value: both };
    sh.vertexShader = 'attribute float tc;\nvarying float vTc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTc = tc;');
    sh.fragmentShader = 'uniform float uTrans, uInner, uBoth;\nvarying float vTc;\n' + sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
 { float fi = max(uBoth, gl_FrontFacing ? 0. : 1.) * step(.001, uInner); iblIrradiance = mix(iblIrradiance, vec3(dot(iblIrradiance, vec3(.3, .59, .11))), .8 * fi); radiance = mix(radiance, vec3(dot(radiance, vec3(.3, .59, .11))), .7 * fi); }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
 reflectedLight.directDiffuse += diffuseColor.rgb * dot(directionalLights[0].color, vec3(.333)) * RECIPROCAL_PI * uInner * max(uBoth, gl_FrontFacing ? 0. : 1.) * vec3(1., .95, .86);
 { float bl = max(0., -dot(normal, directionalLights[0].direction)); float fv = fract(vMapUv.y); float rb = smoothstep(.03, .14, min(fv, 1. - fv));
   float sp = 1. - .6 * (1. - smoothstep(.008, .022, abs(vTc - .22))) - .6 * (1. - smoothstep(.008, .022, abs(vTc - .68)));
   reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * bl * uTrans * (.4 + .6 * rb) * max(sp, .2) * vec3(1., .96, .88); }
#endif`); };
  m.customProgramCacheKey = () => 'sfTrans4' + k + m.side + inner + both; return m; }

// bare aluminium: neutral bounce light from the fabric and the ground (proportional to the sun, stronger on the side turned away) and a desaturated environment, so it is not blue in shade
function bareShader(m, k) { m.onBeforeCompile = sh => { sh.uniforms.uFill = { value: k };
    sh.fragmentShader = 'uniform float uFill;\n' + sh.fragmentShader
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
 iblIrradiance = mix(iblIrradiance, vec3(dot(iblIrradiance, vec3(.3, .59, .11))), .8); radiance = mix(radiance, vec3(dot(radiance, vec3(.3, .59, .11))), .7);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
 { float nd = max(0., dot(normal, directionalLights[0].direction)); reflectedLight.directDiffuse += diffuseColor.rgb * dot(directionalLights[0].color, vec3(.333)) * RECIPROCAL_PI * uFill * (1. - .6 * nd) * vec3(1., .985, .96); }
#endif`); };
  m.customProgramCacheKey = () => 'sfBare1' + k; return m; }

function mats(ctx, state, seed) { return once('mats' + state + seed, () => {
  const war = state === 'war', LOW = '#aeb5b3';
  const phys = (o) => new THREE.MeshPhysicalMaterial({ roughness: .62, clearcoat: .12, clearcoatRoughness: .55, envMapIntensity: .9, ...o });
  const fab = fabTex(!war), fus = fusTex(!war), met = metTex(!war), cm = war ? camoTex(seed) : null;
  const skin = (t, o = {}) => phys({ color: '#ffffff', map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, ...o });
  const m = {
    fab: war ? camoShader(skin(fab), cm, LOW) : transShader(skin(fab, { color: '#faf6ee', roughness: .8, clearcoat: .05, sheen: .2, sheenColor: C('#f3ede2'), sheenRoughness: .6 }), .32),
    fabOpen: war ? null : transShader(skin(fab, { color: '#faf6ee', roughness: .8, clearcoat: .05, sheen: .2, sheenColor: C('#f3ede2'), sheenRoughness: .6, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), .32, .12),
    flap: war ? null : transShader(skin(fab, { color: '#faf6ee', roughness: .8, clearcoat: .05, sheen: .2, sheenColor: C('#f3ede2'), sheenRoughness: .6, side: THREE.DoubleSide }), .32, .12, 1),
    fus: war ? camoShader(skin(fus), cm, LOW) : transShader(skin(fus, { color: '#faf6ee', roughness: .8, clearcoat: .05 }), .15),
    met: war ? camoShader(skin(met, { roughness: .5, clearcoat: .22, clearcoatRoughness: .4 }), cm, LOW) : skin(met, { roughness: .55, clearcoat: .1 }),
    strut: phys({ color: war ? '#8e979b' : '#c3c6bc', roughness: .48, clearcoat: .2, metalness: war ? 0 : .25 }),
    alu: new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 1, roughness: .34, envMapIntensity: 1.2 }),
    bare: bareShader(new THREE.MeshStandardMaterial({ color: '#dcdbd6', metalness: .12, roughness: .45, envMapIntensity: 1 }), .2),   // bare aluminium: light neutral, matte, readable in shade too
    steel: new THREE.MeshStandardMaterial({ color: '#9da3aa', metalness: 1, roughness: .32, envMapIntensity: 1.2 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2a2c30', metalness: .6, roughness: .45 }),
    eng: new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: .7, roughness: .42 }),
    exh: heatMat(),
    rubber: new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: .88, metalness: 0 }),
    hubc: phys({ color: war ? '#9ea6a8' : '#c8cbbf', roughness: .5 }),
    inter: new THREE.MeshStandardMaterial({ color: '#3f463b', roughness: .85 }),
    leather: new THREE.MeshStandardMaterial({ color: '#4a3324', roughness: .65 }),
    brass: M.brass(.28), wire: new THREE.MeshStandardMaterial({ color: '#8f959c', metalness: 1, roughness: .3, envMapIntensity: 1.1 }),
    prop: new THREE.MeshStandardMaterial({ color: '#c3c8cd', metalness: 1, roughness: .26, envMapIntensity: 1.3 }),
    yellow: phys({ color: '#e7b628', roughness: .45 }),
    torp: new THREE.MeshStandardMaterial({ color: '#7b828a', metalness: .85, roughness: .36, envMapIntensity: 1.15 }),
    gauge: new THREE.MeshStandardMaterial({ color: '#e6e0cf', roughness: .5 }),
    gun: new THREE.MeshStandardMaterial({ color: '#25272b', metalness: .7, roughness: .4 }),
    thread: new THREE.MeshStandardMaterial({ color: '#6e5538', roughness: .75 }),
    hole: new THREE.MeshStandardMaterial({ color: '#211d18', roughness: .8 }),
    cavity: bareShader(new THREE.MeshStandardMaterial({ color: '#a8916b', roughness: .9, side: THREE.DoubleSide }), .25),   // wing cavity: warm light coming through the fabric
    glass: M.glass(ctx),
  };
  return m; }); }
// heat-tinted exhaust metal: bronze, blue-violet and straw temper colours
const heatMat = () => once('heat', () => { const t = M.bake(256, (u, v) => { const h = M.pn(u, v, 5, 11), s = M.pn(u, v, 13, 4); let c = mixc(rgb('#6f4b2e'), rgb('#3c3747'), sst(.35, .65, h)); c = mixc(c, rgb('#9c8667'), sst(.6, .8, s) * .6); return [...c, .5 + .2 * s, .42 + .2 * h]; }, { rough: true, strength: .8 });
  return new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, metalness: .82, roughness: 1, envMapIntensity: 1 }); });
const discTex = ctx => once('disc2', () => ctx.util.canvasTex(512, 512, (g, w, h) => { const cx = w / 2, cy = h / 2, R = w / 2;
  g.clearRect(0, 0, w, h); g.lineCap = 'round';
  for (let r = 0; r < R; r++) { const u = r / R; if (u < .1) continue; const a = .035 * sst(.1, .2, u) * (1 - sst(.9, .93, u)); g.strokeStyle = `rgba(128,130,134,${a.toFixed(3)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.stroke(); }
  for (let b = 0; b < 3; b++) for (let k = -24; k <= 24; k++) { const an = b * 2 * PI / 3 + k * .018, a = .055 * Math.exp(-((k / 10) ** 2)); g.strokeStyle = `rgba(96,98,102,${a.toFixed(3)})`; g.lineWidth = R * .03;
    g.beginPath(); g.moveTo(cx + Math.cos(an) * R * .18, cy + Math.sin(an) * R * .18); g.lineTo(cx + Math.cos(an) * R * .9, cy + Math.sin(an) * R * .9); g.stroke(); }
  g.strokeStyle = 'rgba(214,178,70,.32)'; g.lineWidth = R * .022; g.beginPath(); g.arc(cx, cy, R * .952, 0, PI * 2); g.stroke(); }));
// national roundels: type A1 (yellow outer ring) on the fuselage, B (blue and red) on the upper wing, A (blue, white, red) under the lower wing; fin flash red-white-blue
const roundelTex = (ctx, type) => once('rnd' + type, () => ctx.util.canvasTex(256, 256, (g, w) => { const c = w / 2, R = w / 2 - 2;
  g.clearRect(0, 0, w, w); const ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, PI * 2); g.fill(); };
  const Y = '#d9ad35', B = '#273866', W = '#e6e3d8', Rd = '#a3292b';
  if (type === 'A1') { ring(R, Y); ring(R * 5 / 7, B); ring(R * 3 / 7, W); ring(R / 7, Rd); }
  else if (type === 'B') { ring(R, B); ring(R * .4, Rd); } else { ring(R, B); ring(R * .6, W); ring(R * .2, Rd); } }));
const flashTex = ctx => once('flash', () => ctx.util.canvasTex(192, 256, (g, w, h) => { const c = ['#a3292b', '#e6e3d8', '#273866']; for (let i = 0; i < 3; i++) { g.fillStyle = c[i]; g.fillRect(i * w / 3, 0, w / 3 + 1, h); } }));
const decalMat = tex => new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .5, roughness: .58, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// ── parts ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
// three-blade fixed-pitch metal propeller: blade along +Y, plane of rotation Y–Z, axis X (forward); r0–r1 = the slice of the blade (the tip is yellow)
function bladeGeo(r0, r1, nR, nS) { const P = [];
  for (let i = 0; i <= nR; i++) { const r = r0 + (r1 - r0) * i / nR, u = clamp((r - .14) / (PROP_R - .14));
    let c = .075 + .135 * Math.sin(Math.min(1, u * 1.7) * PI / 2); if (u > .84) c *= Math.sqrt(Math.max(.03, 1 - ((u - .84) / .16) ** 2));
    let tk = c * (.17 - .11 * u); if (u < .08) { c = .1; tk = .1; }
    const beta = Math.atan(2.4 / (2 * PI * Math.max(r, .25))), cb = Math.cos(beta), sb = Math.sin(beta), row = [];
    for (let k = 0; k <= nS; k++) { const ph = 2 * PI * k / nS, sc = c / 2 * Math.cos(ph), stv = tk / 2 * Math.sin(ph) * (Math.cos(ph) > 0 ? 1 : .55);
      row.push([sc * sb + stv * cb, r, sc * cb - stv * sb]); }
    P.push(row); }
  const g = grid(P, (p, i, k) => [k / nS, p[1]]); return g; }
function wheelGeo(R, W, seg) { // axis Z, centred on the origin
  const tire = G.lathe([[R * .64, -W * .42], [R * .78, -W * .5], [R * .92, -W * .48], [R, -W * .26], [R, W * .26], [R * .92, W * .48], [R * .78, W * .5], [R * .64, W * .42]], seg).rotateX(PI / 2);
  const hub = G.lathe([[0, -W * .44], [R * .5, -W * .44], [R * .64, -W * .4], [R * .66, 0], [R * .64, W * .4], [R * .5, W * .44], [R * .22, W * .5], [0, W * .52]], seg).rotateX(PI / 2);
  return { tire, hub }; }
function torpGeo(q) { const L2 = TORP.len / 2, R = TORP.r, seg = q ? 32 : 10;
  const pr = [[.0, -2.47], [.03, -2.46], [.05, -2.40], [.06, -2.33], [.09, -2.22], [.14, -2.06], [.185, -1.85], [.215, -1.62], [R, -1.38], [R, L2 - .34], [.225, L2 - .22], [.205, L2 - .13], [.17, L2 - .065], [.12, L2 - .025], [.06, L2 - .005], [0, L2]];
  const body = latheX(pr, seg), band = latheX([[R + .004, -.5], [R + .004, -.44]], seg), fins = [], box = [];
  if (q) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; fins.push(tf(G.rbox(.34, .17, .006, .002), -2.24, 0, 0, 0, 0, 0).translate(0, 0, 0)); const f = fins[fins.length - 1]; f.translate(0, .135, 0); f.rotateX(a);
    const b = tf(G.rbox(.24, .006, .36, .002), -2.31, .18, 0); b.rotateX(a); box.push(b); }
  const props = []; if (q) for (const [x, a] of [[-2.43, 0], [-2.465, PI / 2]]) { const p = tf(G.rbox(.025, .2, .03, .005), x, 0, 0, a); props.push(p); }
  return { body: merge([body, band]), fins: q ? merge([...fins, ...box, ...props]) : null }; }

// ── build ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, { state = 'war', lod = 0, seed = 1 } = {}) {
  const war = state === 'war', hi = !lod, m = mats(ctx, state, seed), group = new THREE.Group(); group.name = 'swordfish';
  const B = {}, add = (k, g) => { if (g) (B[k] = B[k] || []).push(g); };
  const Q = hi ? { nC: 14, ws: .25, nTip: 10, nA: 48, fs: .2, seg: 12, lat: 32 } : { nC: 5, ws: 1.2, nTip: 3, nA: 12, fs: .9, seg: 4, lat: 10 };
  const anchors = {};
  // ── wings ──
  const wingPanel = (W, upper, z0, z1, key, o = {}) => { const fine = hi && !o.plain, st = (fine ? zsA(W, z0, z1) : zs(W, z0, z1, o.step ?? Q.ws, Q.nTip)).map(z => ({ ...sta(W, z, upper), ...(o.t0 ? { t0: o.t0 } : {}), ...(o.t1 ? { t1: o.t1 } : {}) }));
    return surf(st, { nC: Q.nC, vz: 1.24, caps: o.caps || [0, 0], scal: fine }); };
  const hinges = [];
  const aileron = (W, upper, za, zb, side) => { const g = wingPanel(W, upper, za, zb, null, { t0: .772, caps: [1, 1] }); camAttr(g); const sa = sta(W, za, upper), sb = sta(W, zb, upper);
    const A = V(sa.le - .772 * sa.c, foilY(sa, .772, .11, .03, INC), za), Bp = V(sb.le - .772 * sb.c, foilY(sb, .772, .11, .03, INC), zb);
    if (side < 0) { g.copy(mirrorZ(g)); camAttr(g); A.z *= -1; Bp.z *= -1; } const p = hinged(g, A, Bp, m.fab); hinges.push({ p, k: 'ail' }); group.add(p); };
  const wingSide = (side) => { const P = [];
    // upper: outer panel (fold hinge 1.24 → tip), ailerons 3.2–5.7
    P.push(wingPanel(UW, true, UW.fold, 3.2, 'fab', { caps: [1, 1] }), wingPanel(UW, true, 3.2, 5.7, 'fab', { t1: .76, caps: [1, 1] }), wingPanel(UW, true, 5.7, UW.half, 'fab', { caps: [1, 0] }));
    // lower: root → 1.9, ailerons 1.9–4.5, tip (in the build state the starboard side is covered only up to OPEN)
    P.push(wingPanel(LW, false, LW.root, 1.9, 'fab', { caps: [1, 1] }), wingPanel(LW, false, 1.9, 4.5, 'fab', { t1: .76, caps: [1, 1] }));
    const open = !war && side > 0; if (!open) P.push(wingPanel(LW, false, 4.5, LW.half, 'fab', { caps: [1, 0] }));
    for (const g of P) add('fab', side > 0 ? g : mirrorZ(g));
    if (open) add('fabOpen', wingPanel(LW, false, 4.5, OPEN, 'fab', { caps: [1, 0], step: .2 }));
    aileron(UW, true, 3.2, 5.7, side); aileron(LW, false, 1.9, 4.5, side); };
  add('fab', wingPanel(UW, true, -UW.fold, UW.fold, 'fab', { step: .08, caps: [1, 1], plain: true }));       // upper centre section with the cut-out over the pilot
  wingSide(1); wingSide(-1);
  // ── fuselage: metal panels in front (back to the rear edge of the cockpit), fabric behind ──
  add('met', loft(2.06, COCK.x1, { nA: hi ? 64 : Q.nA, step: Q.fs, hole: hi }));
  add('fus', loft(COCK.x1, -7.02, { nA: Q.nA, step: Q.fs * 1.5, hole: false }));
  add('fus', capG(Array.from({ length: Q.nA }, (_, j) => secPt(-7.02, -PI / 2 + 2 * PI * j / Q.nA)), V(-1, 0, 0), p => [p[2], p[1]]));
  // ── tail: fin + rudder (span axis = Y), tailplane + elevators ──
  const finLE = [[1.84, -5.6], [2.62, -5.6], [2.9, -5.82], [3.2, -6.0], [3.5, -6.15], [3.75, -6.32], [3.9, -6.5], [3.98, -6.72], [4.02, -6.96]];
  const rudTE = [[1.84, -7.28], [1.92, -7.55], [2.05, -7.75], [2.3, -7.88], [2.62, -7.92], [3.2, -7.92], [3.5, -7.90], [3.75, -7.80], [3.9, -7.62], [3.98, -7.38], [4.02, -7.06]];
  const itp = (tab, y) => { for (let i = 0; i < tab.length - 1; i++) if (y <= tab[i + 1][0]) { const u = (y - tab[i][0]) / (tab[i + 1][0] - tab[i][0]); return tab[i][1] + (tab[i + 1][1] - tab[i][1]) * u; } return tab[tab.length - 1][1]; };
  const toFin = g => { g.rotateX(-PI / 2); return g; };      // canonical z (span) → Y, canonical y (thickness) → −Z
  { const ysF = [], ysR = []; for (let y = 2.62; y < 4.0; y += hi ? .08 : .4) ysF.push(y); ysF.push(3.995); for (let y = 1.84; y < 4.02; y += hi ? .08 : .4) ysR.push(y); ysR.push(4.018);
    const fs = ysF.map(y => { const le = itp(finLE, y), te = itp(rudTE, y), c = le - te; return { z: y, le, c, y: 0, t0: 0, t1: clamp((le - HINGE_R) / c, .02, 1) }; });
    const rs = ysR.map(y => { const le = itp(finLE, y), te = itp(rudTE, y), c = le - te; return { z: y, le, c, y: 0, t0: clamp((le - HINGE_R) / c + .006, 0, .98), t1: 1 }; });
    add('fab', toFin(surf(fs, { nC: Q.nC, tau: .06, cam: 0, inc: 0, vz: 2.6, caps: [0, 1] })));
    const rg = toFin(surf(rs, { nC: Q.nC, tau: .06, cam: 0, inc: 0, vz: 2.6, caps: [1, 1] })); camAttr(rg); const rp = hinged(rg, V(HINGE_R, 1.84, 0), V(HINGE_R, 4.02, 0), m.fab); hinges.push({ p: rp, k: 'rud' }); group.add(rp); }
  { const TP = { half: 2.235, le: -6.14, te: -7.72, R: .6, f: .47, y: 2.54 }, tpS = z => { const az = Math.abs(z), c0 = TP.le - TP.te; let c = c0, le = TP.le; const z0 = TP.half - TP.R;
      if (az > z0) { const u = Math.min(1, (az - z0) / TP.R); c = Math.max(.02, c0 * Math.sqrt(Math.max(0, 1 - u * u))); le -= TP.f * (c0 - c); } return { z, le, c, y: TP.y }; };
    const zz = []; for (let z = .06; z < TP.half - TP.R; z += hi ? .2 : 1) zz.push(z); for (let i = 0; i <= (hi ? 10 : 3); i++) zz.push(TP.half - TP.R + TP.R * Math.sin(PI / 2 * i / (hi ? 10 : 3)));
    const fixed = zz.map(z => { const s = tpS(z); return { ...s, t1: clamp((s.le - HINGE_E) / s.c, .05, 1) }; }), el = zz.filter(z => tpS(z).le - tpS(z).c < HINGE_E - .06).map(z => { const s = tpS(z); return { ...s, t0: (s.le - HINGE_E) / s.c + .006 }; });
    for (const side of [1, -1]) { const g = surf(fixed, { nC: Q.nC, tau: .07, cam: 0, inc: 0, vz: 0 }); add('fab', side > 0 ? g : mirrorZ(g));
      let e = surf(el, { nC: Q.nC, tau: .07, cam: 0, inc: 0, vz: 0, caps: [1, 1] }); if (side < 0) e = mirrorZ(e); camAttr(e);
      const za = el[0].z * side, zb = el[el.length - 1].z * side, sa = tpS(za), p = hinged(e, V(HINGE_E, TP.y, za), V(HINGE_E, TP.y, zb), m.fab); hinges.push({ p, k: 'elev', side }); group.add(p);
      add('strut', strut([-6.42, 1.93, .06 * side], [-6.55, 2.49, 1.25 * side], .06, .03, Q.seg));                      // strut under the tailplane
      if (hi) add('wireI', [[-6.62, 3.55, .03 * side], [-6.66, 2.585, 1.3 * side], .0035]); } }
  // ── struts: interplane (inner at the fold hinge, outer), cabane ──
  const sparX = (W, z, upper, f) => { const s = sta(W, z, upper); return [s.le - f * s.c, foilY(s, f, .11, .03, INC)]; };
  const wires = [], buckles = [];
  for (const side of [1, -1]) {
    for (const [zu, zl] of [[ST.zi, ST.zi], [ST.zoU, ST.zoL]]) for (const f of [ST.fs, ST.rs]) { const [xu, yu] = sparX(UW, zu, true, f), [xl, yl] = sparX(LW, zl, false, f);
      add('strut', strut([xl, yl + .05, zl * side], [xu, yu - .03, zu * side], .1, .04, Q.seg));
      if (hi) { add('steel', tf(G.rbox(.12, .05, .07, .01), xl, yl + .085, zl * side)); add('steel', tf(G.rbox(.12, .05, .07, .01), xu, yu - .06, zu * side)); } }
    // cabane: N struts from the upper longerons to the centre section
    const [xf, yf] = sparX(UW, .62, true, ST.fs), [xr, yr] = sparX(UW, .62, true, ST.rs);
    add('strut', strut([.55, 2.98, .44 * side], [xf, yf - .04, .62 * side], .08, .035, Q.seg)); add('strut', strut([-.45, 2.95, .44 * side], [xr + .12, yr - .04, .62 * side], .08, .035, Q.seg));
    add('strut', strut([.55, 2.98, .44 * side], [xr + .12, yr - .04, .62 * side], .06, .03, Q.seg));
    // wires: in the plane of the front and of the rear spar a cross between the inner and the outer strut, plus the landing wires of the centre section
    if (hi) for (const f of [ST.fs, ST.rs]) { const [xui, yui] = sparX(UW, ST.zi, true, f), [xuo, yuo] = sparX(UW, ST.zoU, true, f), [xli, yli] = sparX(LW, ST.zi, false, f), [xlo, ylo] = sparX(LW, ST.zoL, false, f);
      const UI = [xui, yui - .04, ST.zi * side], UO = [xuo, yuo - .04, ST.zoU * side], LI = [xli, yli + .05, ST.zi * side], LO = [xlo, ylo + .05, ST.zoL * side];
      const hero = side > 0 && f === ST.fs;
      wires.push({ a: LO, b: UI, r: .0032, hero }, { a: LI, b: UO, r: .0032 });
      if (f === ST.fs) wires.push({ a: [LI[0] + .03, LI[1], LI[2]], b: [UO[0] + .03, UO[1], UO[2]], r: .0032 });             // doubled flying wire
      const [xlr, ylr] = sparX(LW, .5, false, f); wires.push({ a: [xlr, ylr + .04, .5 * side], b: UI, r: .0028 }); } }
  // ── landing gear: oleo leg up to the lower wing, a forward strut, a half axle to the fuselage; tail wheel ──
  const wg = wheelGeo(GEAR.r, GEAR.w, hi ? 28 : 10);
  for (const side of [1, -1]) { const H = [GEAR.x, GEAR.r, GEAR.z * side];
    add('rubber', wg.tire.clone().translate(...H)); add('hubc', wg.hub.clone().translate(...H));
    add('strut', strut([GEAR.x, GEAR.r + .02, (GEAR.z - .1) * side], [.30, 1.70, 1.45 * side], .14, .08, Q.seg));
    add('strut', strut([GEAR.x + .02, GEAR.r, (GEAR.z - .1) * side], [1.44, 1.63, .40 * side], .075, .045, Q.seg));
    add('strut', strut([GEAR.x, GEAR.r - .02, (GEAR.z - .12) * side], [.58, 1.54, .42 * side], .075, .045, Q.seg));
    if (hi) add('steel', rod([GEAR.x, GEAR.r, (GEAR.z - .14) * side], [GEAR.x, GEAR.r, (GEAR.z + .1) * side], .035, 12)); }
  { const tw = wheelGeo(TW.r, .07, hi ? 18 : 8); add('rubber', tw.tire.translate(TW.x, TW.y, 0)); add('hubc', tw.hub.translate(TW.x, TW.y, 0));
    add('steel', tf(G.rbox(.22, .05, .012, .004), TW.x + .06, TW.y + .1, .05, 0, 0, -.6)); add('steel', tf(G.rbox(.22, .05, .012, .004), TW.x + .06, TW.y + .1, -.05, 0, 0, -.6));
    add('strut', strut([TW.x + .12, TW.y + .17, 0], [-6.42, 1.9, 0], .07, .05, Q.seg)); }
  // ── nine-cylinder radial engine in the ring cowling, exhaust collector ring at the front ──
  add('met', latheX([[.715, RING.x0], [.725, 2.15], [.726, 2.40], [.70, 2.53], [.685, 2.545], [.665, 2.52], [.66, 2.30], [.668, RING.x0 + .02], [.70, RING.x0]], Q.lat * 2).translate(0, THR, 0));
  add('exh', new THREE.TorusGeometry(.685, .042, hi ? 12 : 5, Q.lat * 2).rotateY(PI / 2).translate(2.53, THR, 0));
  if (hi) for (const [x, r] of [[2.45, .719], [1.945, .7175]]) add('alu', new THREE.TorusGeometry(r, .0055, 6, 96).rotateY(PI / 2).translate(x, THR, 0));   // polished edges of the ring
  add('dark', latheX([[.2, 2.0], [.67, 2.0], [.67, 2.01], [.2, 2.01]], Q.lat).translate(0, THR, 0));
  add('eng', latheX([[.0, 2.02], [.24, 2.04], [.27, 2.14], [.27, 2.33], [.24, 2.43], [.19, 2.52], [.12, 2.6], [.06, 2.64], [.05, 2.72], [0, 2.73]], Q.lat).translate(0, THR, 0));
  if (hi) { const brl = [[.072, .22]], hd = [[.074, .452]]; for (let k = 0; k < 10; k++) { const y = .25 + k * .021; brl.push([.095, y], [.095, y + .008], [.074, y + .011], [.074, y + .021]); } brl.push([.072, .462]);
    for (let k = 0; k < 6; k++) { const y = .46 + k * .022; hd.push([.108, y], [.108, y + .009], [.088, y + .012], [.088, y + .022]); } hd.push([.07, .6], [.03, .615], [0, .618]);
    const cyl = latheY(hd, 14), brG = latheY(brl, 14), heads = [], barrels = [], rods = [], pipes = [], rock = [];
    for (let i = 0; i < 9; i++) { const a = 2 * PI * i / 9, ca = Math.cos(a), sa = Math.sin(a), dir = [0, ca, sa];
      heads.push(cyl.clone().rotateX(a).translate(2.29, THR, 0)); barrels.push(brG.clone().rotateX(a).translate(2.29, THR, 0));
      for (const dx of [.05, -.05]) rock.push(tf(G.rbox(.07, .045, .05, .008), dx, .585, 0).rotateX(a).translate(2.29, THR, 0));
      for (const da of [-.13, .13]) { const b = a + da; rods.push(rod([2.42, THR + .2 * Math.cos(b), .2 * Math.sin(b)], [2.37, THR + .53 * Math.cos(a + da * .4), .53 * Math.sin(a + da * .4)], .009, 6)); }
      pipes.push(G.tube([[2.33, THR + .56 * ca, .56 * sa], [2.45, THR + .62 * ca, .62 * sa], [2.52, THR + .66 * ca, .66 * sa]], .022, 8)); }
    add('alu', merge([...heads, ...rock])); add('eng', merge(barrels)); add('steel', merge(rods)); add('exh', merge(pipes));
    add('steel', new THREE.TorusGeometry(.36, .009, 6, 64).rotateY(PI / 2).translate(2.43, THR, 0));
    // exhaust pipe down to the starboard side (from the collector ring under the fuselage)
    add('exh', G.tube([[2.5, THR - .64, .18], [2.3, THR - .72, .3], [1.7, 1.42, .42], [1.2, 1.4, .48]], .055, 10)); }
  // ── propeller (group at the hub, turns about X) ──
  const propG = new THREE.Group(); propG.position.set(HUBX, THR, 0); group.add(propG);
  const bl = [], tips = []; for (let i = 0; i < 3; i++) { const a = 2 * PI * i / 3 + .3; bl.push(bladeGeo(.14, 1.6, hi ? 16 : 3, hi ? 10 : 4).rotateX(a)); tips.push(bladeGeo(1.6, PROP_R, hi ? 5 : 1, hi ? 10 : 4).rotateX(a)); }
  const blades = new THREE.Group(); propG.add(blades);
  for (const [gs, mt] of [[bl, m.prop], [tips, m.yellow]]) { const me = new THREE.Mesh(merge(gs), mt); me.castShadow = true; me.receiveShadow = true; blades.add(me); }
  { const hub = new THREE.Mesh(merge([latheX([[.16, -.08], [.17, .02], [.15, .1], [.11, .17], [.05, .21], [0, .22]], Q.lat), latheX([[.06, -.2], [.06, -.08]], 12)]), m.alu); hub.castShadow = true; propG.add(hub); }
  const discMat = ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: discTex(ctx), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .7, metalness: 0, envMapIntensity: .3, opacity: 0 }));   // per instance
  const disc = new THREE.Mesh(new THREE.RingGeometry(.16, PROP_R, 64, 1).rotateY(PI / 2), discMat); disc.renderOrder = 2; disc.visible = false; propG.add(disc);
  // ── cockpit: opening, leather rim, interior, windscreen, seat, control column, instruments ──
  if (hi) { const rim = []; const N = 14; for (let i = 0; i <= N; i++) rim.push(secPt(COCK.x0 + (COCK.x1 - COCK.x0) * i / N, TH0, 1, .004));
    for (let i = 1; i < 6; i++) rim.push(secPt(COCK.x1, TH0 + (TH1 - TH0) * i / 6, 1, .004)); for (let i = N; i >= 0; i--) rim.push(secPt(COCK.x0 + (COCK.x1 - COCK.x0) * i / N, TH1, 1, .004));
    for (let i = 1; i < 6; i++) rim.push(secPt(COCK.x0, TH1 - (TH1 - TH0) * i / 6, 1, .004));
    add('leather', G.tube(rim, .028, 8, true, .3));
    add('inter', flipG(loft(COCK.x0 + .02, COCK.x1 - .02, { nA: Q.nA, k: .955, step: .3 })));
    const bulk = x => { const loop = []; for (let j = 0; j <= 24; j++) loop.push(secPt(x, -PI / 2 + PI * 2 * j / 24, .955)); return loop; };
    add('inter', capG(bulk(COCK.x0 + .02), V(-1, 0, 0), p => [p[2], p[1]])); add('inter', capG(bulk(COCK.x1 - .02), V(1, 0, 0), p => [p[2], p[1]]));
    add('inter', tf(new THREE.PlaneGeometry(2.4, .9).rotateX(-PI / 2), -1.75, 1.82, 0));
    add('dark', tf(G.rbox(.42, .07, .4, .02), -1.12, 2.12, 0)); add('dark', tf(G.rbox(.05, .55, .42, .02), -1.36, 2.42, 0, 0, 0, -.18));
    add('steel', rod([-.78, 1.83, 0], [-.8, 2.42, 0], .014, 8)); add('dark', new THREE.TorusGeometry(.045, .012, 6, 14).translate(-.8, 2.47, 0));
    for (let i = 0; i < 6; i++) add('gauge', tf(new THREE.CylinderGeometry(.034, .034, .012, 14).rotateZ(PI / 2), COCK.x0 - .035, 2.6 + (i > 2 ? .1 : 0), (i % 3 - 1) * .13));
    add('dark', tf(G.rbox(.4, .06, .4, .02), -1.95, 2.1, 0));                                                     // observer's seat
    // windscreen in front of the pilot
    add('glass', new THREE.PlaneGeometry(.46, .2).rotateY(PI / 2).rotateZ(.5).translate(-.6, 3.03, 0));
    add('steel', G.tube([[-.66, 2.95, -.235], [-.6, 3.12, -.23], [-.58, 3.15, 0], [-.6, 3.12, .23], [-.66, 2.95, .235]], .008, 6)); }
  // ── nose details: louvres behind the ring, ring latches, a footstep, pitot tube on the starboard outer strut, the folded arrester hook ──
  if (hi) { for (const side of [1, -1]) { const th = .44, P = secPt(1.64, th, 1, .006), P2 = secPt(1.64, th + .01), P1 = secPt(1.64, th - .01), ty = P2[1] - P1[1], tz = P2[2] - P1[2], l = Math.hypot(ty, tz), ny = -tz / l, nz = ty / l, phi = -Math.asin(ny);
      const lv = [tf(G.rbox(.32, .26, .012, .004), 0, 0, 0)]; for (let k = 0; k < 7; k++) lv.push(tf(G.rbox(.28, .02, .03, .004), 0, -.1 + k * .033, .012, -.55));
      const g = merge(lv); g.rotateX(phi); if (side < 0) { g.scale(1, 1, -1); flipG(g); } g.translate(P[0], P[1], P[2] * side); add('strut', g);
      add('dark', tf(G.rbox(.3, .23, .004, .002), P[0], P[1], (P[2] - .004) * side, phi * side)); }
    for (const a of [.9, 2.25, -.9, -2.25]) add('steel', tf(G.rbox(.07, .025, .03, .006), 2.2, THR + .728 * Math.cos(a), .728 * Math.sin(a), a));
    add('steel', G.tube([[-2.28, 1.6, -.5], [-2.28, 1.33, -.53], [-2.44, 1.33, -.53], [-2.44, 1.6, -.5]], .011, 6, false, .1));
    { const [x, y] = sparX(LW, ST.zoL, false, ST.fs), [xu, yu] = sparX(UW, ST.zoU, true, ST.fs), mx = (x + xu) / 2 + .04, my = (y + yu) / 2 + .2, mz = (ST.zoL + ST.zoU) / 2;
      add('steel', rod([mx, my, mz], [mx + .5, my, mz], .008, 8)); add('steel', rod([mx + .45, my, mz], [mx + .62, my, mz], .013, 10)); add('steel', rod([mx + .2, my, mz], [mx + .02, my - .2, mz], .006, 6)); }
    for (const side of [1, -1]) add('steel', rod([-4.25, 1.73, .17 * side], [-5.5, 1.82, .02 * side], .016, 8));
    add('dark', G.tube([[-5.48, 1.83, 0], [-5.62, 1.8, 0], [-5.68, 1.74, 0], [-5.64, 1.7, 0]], .025, 8)); }
  // ── rear gun (war only, folded down on the fuselage spine) ──
  if (war && hi) { add('gun', tf(G.rbox(.3, .09, .075, .012), -2.86, 2.95, 0)); add('gun', rod([-2.98, 2.95, 0], [-3.62, 2.93, 0], .016, 10)); add('gun', tf(new THREE.CylinderGeometry(.085, .085, .045, 20), -2.83, 3.02, 0));
    add('steel', tf(G.rbox(.06, .1, .2, .01), -3.3, 2.9, 0)); }
  // ── torpedo with its crutches ──
  const torpG = new THREE.Group(); torpG.position.set(TORP.x, TORP.y, 0); torpG.rotation.z = TORP.pitch; group.add(torpG);
  { const tg = torpGeo(hi); const tb = new THREE.Mesh(tg.body, m.torp); tb.castShadow = tb.receiveShadow = true; torpG.add(tb); if (tg.fins) { const tf2 = new THREE.Mesh(tg.fins, m.torp); tf2.castShadow = true; torpG.add(tf2); } }
  if (hi) for (const xs of [.55, -.95]) for (const side of [1, -1]) add('steel', strut([TORP.x + xs, 1.53, .3 * side], [TORP.x + xs, TORP.y + .19 - xs * TORP.pitch, .12 * side], .05, .02, 8));
  if (hi) add('steel', tf(G.rbox(.5, .06, .16, .015), TORP.x - .15, 1.48, 0));
  // ── unfinished tip of the starboard lower wing (build): spars, ribs with lightening holes, tip bow, a loose corner of fabric ──
  let flap = null, flap0 = null, flapIdx = null;
  // second featured wire: a short diagonal brace in the rear triangle of the last bay, from the rib corner at z = 6.066 by the trailing-edge tube to the rear spar;
  // turnbuckle centre 0.20 m ahead of the trailing edge (x −1.12), within reach of a character standing behind the trailing edge
  const W2 = (() => { const za = ST.zi + RIB * 19, sA = sta(LW, za + .006, false), xA = sA.le - sA.c + .025, xB = sparX(LW, OPEN, false, ST.rs)[0] - .021, xC = -1.12;
    const yAt = (x, z) => { const s = sta(LW, z, false); return foilY(s, (s.le - x) / s.c, .11, .03, INC); };
    const a = V(xA, yAt(xA, za + .006), za + .006), b = V(xB, yAt(xB, 6.128), 6.128), d = b.clone().sub(a), len = d.length(); d.normalize();
    const n = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), sb = (xC - a.x) / d.x; return { a, d, len, n, bin: d.clone().cross(n).normalize(), sb, pos: a.clone().addScaledVector(d, sb), r: .0032 }; })();
  if (!war && hi) { const ribs = []; for (let k = 16; k <= 20; k++) ribs.push(ST.zi + RIB * k);
    const ptube = (pts, r, rad = 6, k = 2, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'catmullrom', .3), Math.max(4, pts.length * k), r, rad, closed);
    const cont = (s, up, off, n = 18, t0 = 0, t1 = 1) => Array.from({ length: n + 1 }, (_, i) => foil(s, t0 + (t1 - t0) * (1 - Math.cos(PI * i / n)) / 2, up, .11, .03, INC, off));
    // rib: a web in the shape of the section with flanged lightening holes, upper and lower cap strips (a strip with rounded edges); t1 < 1 = a short nose rib
    const ribGeo = (z, t1 = 1) => { const s = sta(LW, z, false), up = cont(s, true, -.006, 16, 0, t1), dn = cont(s, false, -.006, 16, 0, t1), sh = new THREE.Shape(), parts = [], lips = [];
      [...up, ...dn.slice().reverse()].forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
      const holes = t1 < 1 ? 1 : s.c > 1.2 ? 5 : s.c > .6 ? 3 : 1;
      for (let h = 0; h < holes; h++) { const t = t1 < 1 ? .1 : .12 + .72 * (h + .5) / holes, x = s.le - t * s.c, yc = foilY(s, t, .11, .03, INC), r = Math.min(.05, .3 * .11 * thk(t) * s.c);
        if (r > .012) { const hp = new THREE.Path(); hp.absarc(x, yc, r, 0, PI * 2, true); sh.holes.push(hp); for (const dz of [-.0034, .0034]) lips.push(new THREE.TorusGeometry(r + .002, .0032, 5, 20).translate(x, yc, z + dz)); } }
      const web = new THREE.ExtrudeGeometry(sh, { depth: .005, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 14 }); web.translate(0, 0, z - .0025); parts.push(web, ...lips);
      for (const u of [true, false]) { const c = cont(s, u, -.002, 16, 0, t1), P = c.map(p => [[p[0], p[1], z - .014], [p[0], p[1], z + .014]]);
        parts.push(grid(P, p => [p[0], p[2]]), flipG(grid(P, p => [p[0], p[2]]))); for (const dz of [-.014, .014]) parts.push(ptube(c.map(p => [p[0], p[1], z + dz]), .0032, 5, 2)); }
      return merge(parts); };
    for (const z of ribs) add('bare', ribGeo(z));
    for (let k = 0; k < ribs.length - 1; k++) add('bare', ribGeo((ribs[k] + ribs[k + 1]) / 2, ST.fs + .02));
    // spars: boxes with rounded edges out to the tip bow; the tip bow is a tube joining the leading and the trailing edge
    const spanEnd = f => { let a = OPEN, b = LW.half; const x = sta(LW, OPEN, false).le - f * LW.c; for (let i = 0; i < 40; i++) { const mz = (a + b) / 2, s = sta(LW, mz, false); if (s.le - s.c < x) a = mz; else b = mz; } return (a + b) / 2; };
    for (const f of [ST.fs, ST.rs]) { const s = sta(LW, OPEN, false), hgt = .11 * thk(f) * s.c * .86, P0 = sparX(LW, OPEN, false, f), z0 = OPEN - .25, z1 = spanEnd(f) - .012;
      add('bare', tf(G.rbox(.034, hgt, z1 - z0, .007, 2), P0[0], P0[1], (z0 + z1) / 2)); }
    const bow = []; for (let i = 0; i <= 22; i++) { const z = OPEN + (LW.half - OPEN) * Math.sin(PI / 2 * i / 22), s = sta(LW, Math.min(z, LW.half - .004), false); bow.push([s.le, foilY(s, 0, .11, .03, INC), z]); }
    for (let i = 22; i >= 0; i--) { const z = OPEN + (LW.half - OPEN) * Math.sin(PI / 2 * i / 22), s = sta(LW, Math.min(z, LW.half - .004), false); bow.push([s.le - s.c, foilY(s, 1, .11, .03, INC), z]); }
    add('bare', ptube(bow, .013, 8, 3));
    // cross bracing between the spars in every bay
    for (let k = 0; k < ribs.length - 1; k++) { const za = ribs[k], zb = ribs[k + 1], a = sparX(LW, za, false, ST.fs), b = sparX(LW, zb, false, ST.rs), c = sparX(LW, za, false, ST.rs), d = sparX(LW, zb, false, ST.fs);
      add('steel', rod([a[0] - .02, a[1], za], [b[0] + .02, b[1], zb], .003, 5)); add('steel', rod([c[0] + .02, c[1], za], [d[0] - .02, d[1], zb], .003, 5)); }
    // dark wing cavity behind the open end (a sense of depth)
    { const s = sta(LW, OPEN - RIB, false), loop = [...cont(s, true, -.004, 16), ...cont(s, false, -.004, 16).reverse()]; add('cavity', capG(loop, V(0, 0, 1), p => [p[0], p[1]])); }
    // fabric edge: a hem folded around the last rib + a row of big slanted stitches through the hem (upper and lower side)
    { const s = sta(LW, OPEN, false), hem = [...cont(s, true, .002, 28), ...cont(s, false, .002, 28).reverse().slice(1, -1)]; add('fabOpen', ptube(hem.map(p => [p[0], p[1], OPEN - .002]), .0065, 6, 2, true));
      const sti = []; for (const u of [true, false]) for (let i = 0; i < 78; i++) { const t = .015 + .97 * i / 77, p = foil(s, t, u, .11, .03, INC, .0075), q = foil(s, Math.min(1, t + .01), u, .11, .03, INC, .0075), sl = i % 2 ? .35 : -.35;
        const g = new THREE.CapsuleGeometry(.0019, .024, 2, 5); g.rotateX(PI / 2); g.rotateY(sl); g.rotateZ(Math.atan2(q[1] - p[1], q[0] - p[0])); g.translate(p[0], p[1], OPEN - .006); sti.push(g); }
      add('thread', merge(sti)); }
    // loose corner: the fabric runs about 0.35 m past the last rib and hangs down (flutters through set({ flutter }))
    { const s = sta(LW, OPEN, false), nu = 10, nv = 7, P = [];
      for (let i = 0; i <= nu; i++) { const t = .55 + .43 * i / nu, row = []; for (let j = 0; j <= nv; j++) { const w = j / nv, p = foil(s, t, true, .11, .03, INC, .003), reach = .32 * (.35 + .65 * Math.sin(PI * i / nu * .9 + .2));
          row.push([p[0] - .03 * w, p[1] + .012 * Math.sin(PI * w) - .07 * w * w, OPEN + reach * w]); } P.push(row); }
      const g = grid(P, (p, i, j) => [-p[0], p[2] - 1.24]); flap0 = Float32Array.from(g.attributes.position.array); flapIdx = { nu, nv };
      flap = new THREE.Mesh(g, m.flap); flap.name = 'sf_flap'; flap.castShadow = false; flap.receiveShadow = true; group.add(flap); } }
  // ── wires (InstancedMesh, thickness × wireK), turnbuckles, the featured wire with its turnbuckle ──
  const wireUnit = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), plain = wires.filter(w => !w.hero);
  for (const w of B.wireI || []) plain.push({ a: w[0], b: w[1], r: w[2] }); delete B.wireI;
  const wireMesh = plain.length ? new THREE.InstancedMesh(wireUnit, m.wire, plain.length) : null; if (wireMesh) { wireMesh.castShadow = true; wireMesh.frustumCulled = false; group.add(wireMesh); }
  const setWires = k => { if (!wireMesh) return; const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(); plain.forEach((w, i) => { const A = V(...w.a), d = V(...w.b).sub(A), len = d.length();
    q.setFromUnitVectors(V(0, 1, 0), d.normalize()); mx.compose(A, q, s.set(w.r * k, len, w.r * k)); wireMesh.setMatrixAt(i, mx); }); wireMesh.instanceMatrix.needsUpdate = true; };
  if (hi) { const tb = latheY([[.003, 0], [.008, .014], [.0095, .035], [.0095, .075], [.008, .096], [.003, .11]], 10); const bs = [];
    for (const w of plain) { if (w.r < .003) continue; const A = V(...w.a), d = V(...w.b).sub(A), len = d.length(); d.normalize(); const at = A.clone().addScaledVector(d, Math.min(.42, len * .15));
      bs.push(tb.clone().translate(0, -.055, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)).translate(at.x, at.y, at.z)); }
    if (bs.length) add('brass', merge(bs)); }
  let heroW = null, heroB = null, heroBase = null, heroA = null, heroD = null, heroN = null, heroS = 0;
  const hw = wires.find(w => w.hero);
  const HW_ = hw || (() => { const [xui, yui] = sparX(UW, ST.zi, true, ST.fs), [xlo, ylo] = sparX(LW, ST.zoL, false, ST.fs); return { a: [xlo, ylo + .05, ST.zoL], b: [xui, yui - .04, ST.zi], r: .0032 }; })();
  { heroA = V(...HW_.a); heroD = V(...HW_.b).sub(heroA); const len = heroD.length(); heroD.normalize(); heroN = V(1, 0, 0).addScaledVector(heroD, -heroD.x).normalize(); heroS = .42 / len;
    const bpos = heroA.clone().addScaledVector(heroD, .42); anchors.buckle = bpos.clone();
    if (hw && hi) { const NS = 48, NR = 6, pos = new Float32Array((NS + 1) * (NR + 1) * 3), idx = [], uv = new Float32Array((NS + 1) * (NR + 1) * 2);
      for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + 1, c = a + NR + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      heroW = new THREE.Mesh(g, m.wire); heroW.castShadow = true; group.add(heroW); heroBase = { NS, NR, len, bin: heroD.clone().cross(heroN).normalize() };
      // featured turnbuckle, 15 cm: brass barrel, threaded ends, eyes, locking wire
      heroB = mkBuckle().g; heroB.quaternion.setFromUnitVectors(V(0, 1, 0), heroD); heroB.position.copy(bpos); group.add(heroB); } }
  function mkBuckle(holes = false) { const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin); const barrel = latheY([[.0045, -.045], [.0095, -.041], [.0118, -.03], [.0124, 0], [.0118, .03], [.0095, .041], [.0045, .045]], 18);
      const thr = []; for (let k = 0; k <= 14; k++) thr.push([k % 2 ? .0052 : .0044, .045 + k * .0024]); const thrU = latheY(thr, 8), thrD = thrU.clone().scale(1, -1, 1); flipG(thrD);
      const eye = new THREE.TorusGeometry(.0085, .0026, 6, 14).rotateY(PI / 2), eyeU = eye.clone().translate(0, .089, 0), eyeD = eye.clone().translate(0, -.089, 0);
      const shU = rod([0, .078, 0], [0, .082, 0], .0035, 6), lock = []; for (let k = 0; k <= 16; k++) { const a = k * .9; lock.push([.0062 * Math.cos(a), -.002 + k * .0035, .0062 * Math.sin(a)]); }
      const ferr = latheY([[.0032, .097], [.0042, .1], [.0042, .12], [.0032, .124]], 8), ferrD = ferr.clone().scale(1, -1, 1); flipG(ferrD);
      const mb = new THREE.Mesh(barrel, m.brass), ms = new THREE.Mesh(merge([thrU, thrD, eyeU, eyeD, shU, ferr, ferrD]), m.steel), ml = new THREE.Mesh(G.tube(lock, .0007, 4), m.steel);
      for (const o of [mb, ms, ml]) o.castShadow = true; spin.add(mb, ml); g.add(ms);
      if (holes) { const hm = new THREE.Mesh(merge([rod([-.0131, 0, 0], [.0131, 0, 0], .0026, 8), rod([-.0128, .022, 0], [-.0122, .022, 0], .0045, 10), rod([.0122, -.022, 0], [.0128, -.022, 0], .0045, 10)]), m.hole); spin.add(hm); }
      return { g, spin }; }
  // second featured wire (build): vibrates through twang2, its barrel turns through turn2
  let w2W = null, w2B = null, w2S = null;
  anchors.buckle2 = W2.pos.clone(); anchors.buckle2Dir = W2.d.clone();
  if (!war && hi) { const NS = 32, NR = 6, pos = new Float32Array((NS + 1) * (NR + 1) * 3), idx = [], uv = new Float32Array((NS + 1) * (NR + 1) * 2);
    for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + 1, c = a + NR + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    w2W = new THREE.Mesh(g, m.wire); w2W.castShadow = true; w2W.userData.NS = NS; w2W.userData.NR = NR; group.add(w2W);
    const lug = []; for (const [P, q] of [[W2.a, -1], [W2.a.clone().addScaledVector(W2.d, W2.len), 1]]) lug.push(tf(G.rbox(.016, .022, .01, .003), P.x + q * -.008 * W2.d.x, P.y, P.z));
    add('steel', merge(lug));
    const bk = mkBuckle(true); w2B = bk.g; w2S = bk.spin; w2B.quaternion.setFromUnitVectors(V(0, 1, 0), W2.d); w2B.position.copy(W2.pos); group.add(w2B); }
  setWires(1);
  // ── roundels and the fin flash (war only) ──
  if (war) { const dm = { A1: decalMat(roundelTex(ctx, 'A1')), B: decalMat(roundelTex(ctx, 'B')), A: decalMat(roundelTex(ctx, 'A')), F: decalMat(flashTex(ctx)) }, D = { A1: [], B: [], A: [], F: [] };
    // fuselage: type A1 roundel with the yellow ring, diameter 0.9 m, centre x = −3.56
    const xc = -3.56, d = .9, [yt, yb] = sec(xc), yc = (yt + yb) / 2;
    for (const side of [1, -1]) { const P = []; for (let i = 0; i <= 10; i++) { const x = xc + d / 2 - d * i / 10, row = []; for (let j = 0; j <= 12; j++) { const th = (side > 0 ? 0 : PI) + (j / 12 - .5) * 1.5 * side; row.push(secPt(x, th, 1, .004)); } P.push(row); }
      D.A1.push(orient(grid(P, p => [(xc - p[0]) / d + .5, (p[1] - yc) / d + .5]), V(0, 0, side))); }
    // upper wing: type B (diameter 1.45), under the lower wing: type A (1.25)
    const wdec = (W, upper, zc, dd, top) => { const s0 = sta(W, zc, upper), xc2 = s0.le - .45 * s0.c, st = []; for (let i = 0; i <= 8; i++) { const z = zc - dd / 2 + dd * i / 8, s = sta(W, z, upper); st.push({ ...s, t0: clamp((s.le - (xc2 + dd / 2)) / s.c, 0, 1), t1: clamp((s.le - (xc2 - dd / 2)) / s.c, 0, 1) }); }
      return surf(st, { nC: 10, off: .004, only: top ? 'up' : 'down', uvF: p => [(xc2 - p[0]) / dd + .5, (p[2] - zc) / dd + .5] }); };
    for (const side of [1, -1]) { D.B.push(wdec(UW, true, 4.95 * side, 1.45, true)); D.A.push(wdec(LW, false, 4.5 * side, 1.25, false)); }
    // fin: red-white-blue flash (red forward), both sides
    { const y0 = 2.85, y1 = 3.55, x0 = -6.25, x1 = -6.95, st = []; for (let i = 0; i <= 6; i++) { const y = y0 + (y1 - y0) * i / 6, le = itp(finLE, y), c = le - itp(rudTE, y); st.push({ z: y, le, c, y: 0, t0: clamp((le - x0) / c, 0, 1), t1: clamp((le - x1) / c, 0, 1) }); }
      for (const up of [true, false]) D.F.push(toFin(surf(st, { nC: 8, tau: .06, cam: 0, inc: 0, off: .003, only: up ? 'up' : 'down', uvF: p => [(x0 - p[0]) / (x0 - x1), (p[2] - y0) / (y1 - y0)] }))); }
    for (const k in D) if (D[k].length) { const me = new THREE.Mesh(merge(D[k]), dm[k]); me.receiveShadow = true; group.add(me); } }
  // ── merge by material ──
  const SK = { fab: [.08, .25, 0, 'fab'], fabOpen: [.08, .25, 0, 'fab'], fus: [.36, .55, .06, 'fus'], met: [.36, .55, .06, 'met'] };
  for (const k in B) { const g = merge(B[k]); if (!g) continue; if (SK[k]) camAttr(g, ...SK[k]); const me = new THREE.Mesh(g, m[k]); me.castShadow = true; me.receiveShadow = true; me.name = 'sf_' + k; group.add(me); }
  // ── anchors (local, flight attitude) ──
  { const s = sta(LW, OPEN, false), tipP = foil(s, .2, true); Object.assign(anchors, {
      tip: V(tipP[0], tipP[1], OPEN), cockpit: V(-1.0, secPt(-1.0, TH0)[1], 0), leanR: V(-1.0, 3.22, .66), leanL: V(-1.0, 3.22, -.66), scarf: V(-1.3, 3.28, 0),
      torp: V(TORP.x, TORP.y, 0), prop: V(HUBX, THR, 0), engine: V(2.29, THR, 0), wheelR: V(GEAR.x, GEAR.r, GEAR.z), wheelL: V(GEAR.x, GEAR.r, -GEAR.z), tail: V(TW.x, TW.y - TW.r, 0),
      strutFlag: (() => { const [x, y] = sparX(UW, ST.zoU, true, ST.fs); return V(x, y - .05, ST.zoU); })() }); }
  // ── set ──
  const cur = { t: 0, prop: 0, twang: 0, twang2: 0, turn2: 0, flutter: 0, torp: war, elevator: 0, rudder: 0, aileron: 0, wireK: 1 };
  const qa = new THREE.Quaternion(), ZA = V(0, 0, 1);
  const swing = (p, a) => p.quaternion.copy(p.userData.q0).multiply(qa.setFromAxisAngle(ZA, a));
  function set(o = {}) { Object.assign(cur, o); const { t, prop, twang, twang2, turn2, flutter, torp, elevator, rudder, aileron, wireK } = cur;
    // propeller: idle = visible blades, full revs = disc
    const w = 2 + 24 * prop * prop; blades.rotation.x = prop > 0 ? -t * w : 0; blades.visible = prop < .92; disc.visible = prop > .6; discMat.opacity = sst(.6, 1, prop); disc.rotation.x = -t * 9;
    torpG.visible = !!torp;
    for (const h of hinges) swing(h.p, h.k === 'ail' ? -aileron : h.k === 'rud' ? rudder : h.side > 0 ? elevator : -elevator);
    setWires(wireK);
    if (heroW) { const { NS, NR, len, bin } = heroBase, p = heroW.geometry.attributes.position, r = HW_.r * wireK, amp = .028 * twang * Math.sin(2 * PI * 13 * t), c = V(), o = V();
      for (let i = 0; i <= NS; i++) { const s = i / NS; c.copy(heroA).addScaledVector(heroD, s * len).addScaledVector(heroN, amp * Math.sin(PI * s));
        for (let j = 0; j <= NR; j++) { const a = 2 * PI * j / NR; o.copy(c).addScaledVector(heroN, r * Math.cos(a)).addScaledVector(bin, r * Math.sin(a)); p.setXYZ(i * (NR + 1) + j, o.x, o.y, o.z); } }
      p.needsUpdate = true; heroW.geometry.computeVertexNormals(); heroW.geometry.computeBoundingSphere();
      if (heroB) heroB.position.copy(anchors.buckle).addScaledVector(heroN, amp * Math.sin(PI * heroS)); }
    if (w2W) { const { NS, NR } = w2W.userData, p = w2W.geometry.attributes.position, r = W2.r * wireK, amp = .028 * twang2 * Math.sin(2 * PI * 13 * t), c = V(), o = V();
      for (let i = 0; i <= NS; i++) { const s = i / NS; c.copy(W2.a).addScaledVector(W2.d, s * W2.len).addScaledVector(W2.n, amp * Math.sin(PI * s));
        for (let j = 0; j <= NR; j++) { const a = 2 * PI * j / NR; o.copy(c).addScaledVector(W2.n, r * Math.cos(a)).addScaledVector(W2.bin, r * Math.sin(a)); p.setXYZ(i * (NR + 1) + j, o.x, o.y, o.z); } }
      p.needsUpdate = true; w2W.geometry.computeVertexNormals(); w2W.geometry.computeBoundingSphere();
      w2B.position.copy(W2.pos).addScaledVector(W2.n, amp * Math.sin(PI * W2.sb / W2.len)); w2S.rotation.y = turn2; }
    if (flap) { const p = flap.geometry.attributes.position, { nu, nv } = flapIdx;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const k = i * (nv + 1) + j, w = j / nv, dy = flutter * w * (.035 * Math.sin(t * 17 + i * .7 - j * .9) + .015 * Math.sin(t * 31 + i * 1.9));
        p.setXYZ(k, flap0[k * 3], flap0[k * 3 + 1] + dy, flap0[k * 3 + 2] - flutter * w * .01 * Math.sin(t * 11 + i)); }
      p.needsUpdate = true; flap.geometry.computeVertexNormals(); } }
  set({});
  return { group, set, anchors, parts: { prop: propG, torp: torpG, hinges, flap }, state, lod };
}
function hinged(geo, A, B, mat) { const piv = new THREE.Object3D(), d = B.clone().sub(A).normalize(); piv.position.copy(A); piv.quaternion.setFromUnitVectors(V(0, 0, 1), d); piv.userData.q0 = piv.quaternion.clone();
  geo.applyMatrix4(new THREE.Matrix4().compose(A, piv.quaternion, V(1, 1, 1)).invert()); const me = new THREE.Mesh(geo, mat); me.castShadow = me.receiveShadow = true; piv.add(me); return piv; }

// separate torpedo (a film drops it and runs it through the water)
export function torpedo(ctx) { const m = mats(ctx, 'war', 1), g = new THREE.Group(), tg = torpGeo(true); g.name = 'torpedo';
  for (const geo of [tg.body, tg.fins]) { const me = new THREE.Mesh(geo, m.torp); me.castShadow = me.receiveShadow = true; g.add(me); } return { group: g }; }

// ── demo ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// ?m=props/swordfish: the asset sheet on world/showcase.js (front 'x'). The war plane stands parked on its three points at the origin, nose +X.
//   t 0–3   sheet angles in hill (?st= overrides): front three-quarter, side, rear three-quarter, high three-quarter (the hero character stands by for scale)
//   t 4–6   light strip: yard, grey, moon
//   before/after views (the cameras, poses and sets of the source demo, in the sea states of world/states_sea.js; t = 0 for waves, flutter and propeller):
//   t 7     war, parked, front three-quarter from the right, on a light grey 24 m plate, sea_grey (no sea)
//   t 8     war, parked, rear three-quarter from the right, same plate and state
//   t 9     build state, parked, close on the unfinished starboard lower wing tip, same plate and state (fabric flap flutter 0.6)
//   t 10    build state parked on a plank jetty 1.4 m above the harbour water (sets/sea.js), low front view past the starboard wheel, sea_day (torpedo shown)
//   t 11    war in flight 14 m above a storm sea, full-revs propeller disc, seen from behind-left above, sea_storm
//   t 12    war in flight 28 m up, banking 6° to port, close from the front-right, propeller disc, no torpedo, sea_dawn (no sea, sky only)
//   feature views (pack states):
//   t 13    in flight, banking turn: ailerons, rudder and elevators deflected, blades with a fading disc (prop 0.8), torpedo, from below on the starboard side, day
//   t 14    torpedo drop: the plane climbing away without its torpedo, torpedo(ctx) falling nose-down below it, propeller disc, from the side, dawn
//   t 15    build state from above and behind the unfinished tip in back light: bare ribs, spars, bracing, hem stitches, loose flap, the second turnbuckle, yard
//   t 16    lod 1: four planes in a row (wireK 2.5) from 50 m, grey
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), Q = ctx.Q, scene = ctx.scene, lod = +(Q.get('lod') || 0);
  await import('../world/states_sea.js');
  const SEA = await import('../sets/sea.js');
  const sf = await build(ctx, { state: 'war', lod }), sb = await build(ctx, { state: 'build' }), tp = torpedo(ctx).group;
  const row = []; for (let i = 0; i < 4; i++) { const r = await build(ctx, { state: 'war', lod: 1, seed: 1 + i % 2 }); park(r.group, { pos: [0, 0, -9 + 6 * i], yaw: .5 }); r.set({ wireK: 2.5 }); row.push(r.group); }
  for (const o of [sb.group, tp, ...row]) { o.visible = false; scene.add(o); }
  const box = (w, d, x, y, z, col) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, .3, d), new THREE.MeshStandardMaterial({ color: col, roughness: .85 })); me.position.set(x, y - .15, z); me.castShadow = me.receiveShadow = true; me.visible = false; scene.add(me); return me; };
  const plate = box(24, 24, 0, 0, 0, '#b9b4ac'), jetty = box(34, 48, -1, 1.4, 20, '#8b6a4a');   // the source demo's stand-ins: a grey test plate and the plank jetty (x −18…16, z −4…44, top 1.4)
  const sea = await SEA.build(ctx, { state: 'sea_day', origin: [0, 0] });
  park(sf.group); sf.set({ t: 0 });
  const K = sf.group;
  const base = { t: 0, prop: 0, torp: true, flutter: 0, elevator: 0, rudder: 0, aileron: 0, wireK: 1, twang: 0, twang2: 0, turn2: 0 };
  const seaOn = st => { scene.add(sea.group); sea.set({ state: st, t: 0 }); };
  const views = [
    { pos: [12.5, 4.2, 10.5], look: [-.3, 1.9, .3], fov: 38, state: 'sea_grey', shadow: { cx: 0, cz: 0, half: 14, dist: 110 }, set() { plate.visible = true; } },
    { pos: [-13.5, 5.6, 9.5], look: [-1.4, 2.0, 0], fov: 38, state: 'sea_grey', shadow: { cx: 0, cz: 0, half: 14, dist: 110 }, set() { plate.visible = true; } },
    { pos: [2.3, 2.75, 9.0], look: [-.45, 1.72, 5.75], fov: 42, state: 'sea_grey', shadow: { cx: 0, cz: 0, half: 14, dist: 110 },
      set() { plate.visible = true; K.visible = false; sb.group.visible = true; park(sb.group); sb.set({ ...base, torp: false, flutter: .6 }); } },
    { pos: [1.122, 3.146, 12.408], look: [1.322, 2.826, 6.21], fov: 47.887, state: 'sea_day', shadow: { cx: 2.6, cz: 3.2, half: 16, dist: 110 },
      set() { jetty.visible = true; K.visible = false; sb.group.visible = true; park(sb.group, { pos: [2.6, 1.4, 3.2], yaw: -1.05 }); sb.set({ ...base, flutter: .5 }); seaOn('sea_day'); } },
    { pos: [-6648, 24, 1550], look: [-6638.8, 13.5, 1500], fov: 52.478, state: 'sea_storm', shadow: { cx: -6644, cz: 1500, half: 16, dist: 110 },
      set() { place(K, { pos: [-6644, 14, 1500], yaw: 0, pitch: .03, roll: -.003 }); sf.set({ ...base, prop: 1 }); seaOn('sea_storm'); } },
    { pos: [-5764.236, 28.4, -178.649], look: [-5769.08, 28.4, -163.399], fov: 36.205, state: 'sea_dawn', shadow: { cx: -5767.543, cz: -161.234, half: 16, dist: 110 },
      set() { place(K, { pos: [-5767.543, 28, -161.234], yaw: 1.276, pitch: 0, roll: -.1 }); sf.set({ ...base, prop: 1, torp: false }); } },
    { pos: [21.8, 3.6, 18.3], look: [-.6, 15.2, .4], fov: 40, state: 'day', shadow: { cx: 0, cz: 0, half: 18, dist: 110 },
      set() { place(K, { pos: [0, 14, 0], yaw: .35, pitch: .06, roll: .42 }); sf.set({ ...base, t: .37, prop: .8, aileron: .26, rudder: .16, elevator: -.12 }); } },
    { pos: [3.5, 9.5, 32], look: [1.4, 11.3, 0], fov: 40, state: 'dawn', shadow: { cx: 0, cz: 0, half: 18, dist: 110 },
      set() { place(K, { pos: [2.4, 12.4, 0], yaw: 0, pitch: .1, roll: 0 }); sf.set({ ...base, prop: 1, torp: false }); tp.visible = true; tp.position.set(1.2, 9.6, 0); tp.rotation.set(0, 0, -.15); } },
    { state: 'yard', shadow: { cx: 0, cz: 3, half: 14, dist: 110 },
      set() { K.visible = false; sb.group.visible = true; park(sb.group); sb.set({ ...base, torp: false, flutter: .6 }); } },
    { pos: [34, 12, 27], look: [0, 1.4, .6], fov: 38, state: 'grey', shadow: { cx: 0, cz: 0, half: 24, dist: 110 }, set() { K.visible = false; for (const r of row) r.visible = true; } },
  ];
  // view 15: camera in the frame of the parked plane (local (0.8, 2.95, 4.3) looking at (−0.5, 1.78, 5.95)), computed once (showcase copies the views)
  { const v = views[8], g = new THREE.Object3D(); park(g); g.updateMatrixWorld(true); v.pos = g.localToWorld(V(.8, 2.95, 4.3)).toArray(); v.look = g.localToWorld(V(-.5, 1.78, 5.95)).toArray(); v.fov = 46; }
  let gr = null;
  const reset = (i, v) => { const onSea = String(v.state).startsWith('sea_'); gr = gr || scene.getObjectByName('showcaseGround'); if (gr) gr.visible = !onSea;
    plate.visible = jetty.visible = sb.group.visible = tp.visible = false; for (const r of row) r.visible = false; scene.remove(sea.group);
    K.visible = true; park(K); sf.set(base); ctx.setRange(...(onSea ? [.05, 2e5] : [])); };   // the source sea demos ran with near 0.05, far 200 km
  return showcase(ctx, K, { front: 'x', views, onView: reset });
}
