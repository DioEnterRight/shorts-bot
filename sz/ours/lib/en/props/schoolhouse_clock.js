// props/schoolhouse_clock.js (Cons & Coins, on the Segment Zero engine): a long-drop octagon WALL CLOCK of the Ansonia "Regulator A" type (schools, offices, stations, shops), whole:
// oak case with a hinged brass bezel, a painted tin dial, two hands that run together, a hinged glass door in the drop, and behind them the movement, the gong and the pendulum.
// Built to sz/ours/MODEL_STANDARD.md section 0. Facts and what is assumed: sz/ours/models/proof/schoolhouse_clock/rounds.md. No maker's name is drawn.
// Units: metres. The wall is the plane z = 0, +Z = into the room, the origin is the middle of the dial (hang it at about 2.1 m). Height .813, width .4445, depth .14.
//   Every wheel of the train runs with the hands, the escape wheel steps with the beat, the anchor and its crutch rock with the pendulum. Shared parts: props/clock_works.js.
//   const K = build(ctx, { scale = 1, time = 10.15, lettering = true }) → { group, set, opens, sections, fixed, drawn, dims, anchors, walk, tick }
//   K.set({ time: hours (3.5 = half past three), swing: -1..1, open: { '<opening>': 0..1 } })   only the passed fields change; a pure function of its arguments
//   K.tick(t, hours) = the clock running at film time t: hands, and the pendulum beating as its length makes it (about 1.3 s there and back)
import * as M from '../kit/mat.js';
import { kit, own, painted, used, finer } from './hand_kit.js';
import { slab, ring as turnedRing, roll as ROLL, worn, smooth, clockGlass, gear, escapeWheel, anchor, spiral, hand, rect } from './clock_works.js';
const { THREE, G } = M;
const PI = Math.PI, RAD = PI / 180, V2 = (x, y) => new THREE.Vector2(x, y);
export const DIM = { W: .4445, H: .813, D: .14, DIAL: .1524 };
const A = DIM.W / 2, TOP = A, BOT = TOP - DIM.H, T8 = Math.tan(PI / 8), DW = .135, DN = .062;   // octagon: half its width; drop: half its width, half the width of its foot
const FZ = .106, PZ = .05, PY = -.03, ROD = .385;   // the front of the case walls; the pendulum's plane, its hanging point and length
const DOOR = { x0: -.093, x1: .093, y0: -.508, y1: -.262 };   // the hole in the front of the drop
const oct = a => { const t = a * T8; return [[t, a], [a, t], [a, -t], [t, -a], [-t, -a], [-a, -t], [-a, t], [-t, a]]; };
// the case seen from the front: the octagon and the drop as one outline, i inside the outer face
const outline = i => { const a = A - .016 - i, t = a * T8, w = DW - i, yb = BOT + .075 + i * .4, yc = BOT + i, y = -(a + t - w); return [[t, a], [a, t], [a, -t], [w, y], [w, yb], [DN - i * .4, yc], [-DN + i * .4, yc], [-w, yb], [-w, y], [-a, -t], [-a, t], [-t, a]]; };
const BOX = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export async function build(ctx, { scale = 1, time = 10.15, lettering = true, parent = null } = {}) {
  const S0 = await kit(ctx), group = new THREE.Group(); group.name = 'schoolhouse clock'; const inner = new THREE.Group(); inner.name = 'schoolhouse clock'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const oak = finer(own(S0.oak, { color: '#70543a', roughness: .66, age: { uAgK: [.75, .45, .7, 3] } }), 1.7), oakIn = finer(own(S0.walnut, { color: '#7a5a3c' }), 1.7), brass = own(S0.brass, { normalMap: null, roughnessMap: null, roughness: .46, color: '#a58a58', age: { uAgK: [.4, .2, .3, 1], uAgT: [.04, .15, .15, .2] } }), dull = own(S0.satin), steel = S0.steel, blued = own(S0.blued, { color: '#1c2436' }), tinB = S0.galvanized, glass = clockGlass(ctx), slot = S0.slot;
  const add = (n, mat, geos, par = inner) => { const g = G.merge(geos.map(x => { if (mat !== oak && mat !== oakIn) return smooth(x); G.boxUV(x = x.index ? x.toNonIndexed() : x); return worn(x); })); const m = new THREE.Mesh(g, mat); m.name = n; m.castShadow = mat !== glass; m.receiveShadow = true; if (mat === glass) m.renderOrder = 2; par.add(m); return m; };
  const part = (n, x, y, z, par = inner) => { const g = new THREE.Group(); g.name = n; g.position.set(x, y, z); par.add(g); return g; };
  const paper = (n, w, h, x, y, z, px, draw) => { const map = painted(px, Math.round(px * h / w), draw); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y, z), new THREE.MeshStandardMaterial({ map, roughness: .55, transparent: true, alphaTest: .4 })); m.name = n; m.receiveShadow = true; return m; };

  // ── the case: a back board, walls 12 mm thick, the octagon board with its moulding, the front of the drop round its door ──
  add('back board', oakIn, [slab(outline(.004), 0, .011)]);
  add('case walls', oak, [slab(outline(0), .001, FZ, [outline(.012)], .0016)]);
  add('octagon board', oak, [slab(oct(A), FZ, FZ + .016, [.156], .0022, 64)]);
  { const g = []; for (const [r0, r1, z] of [[A - .001, A - .017, .007], [A - .017, A - .026, .003]]) g.push(slab(oct(r0), FZ + .015, FZ + .016 + z, [oct(r1)], .0034)); add('octagon moulding', oak, g); }
  { const y = -.175, w = DW + .004, yb = BOT + .073, h = rect(DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1); add('drop front', oak, [slab([[w, y], [-w, y], [-w, yb], [-DN - .003, BOT], [DN + .003, BOT], [w, yb]], FZ - .001, FZ + .01, [h], .0025)]); }
  add('hanging plate', steel, [slab([[-.022, TOP - .028], [.022, TOP - .028], [.022, TOP + .0], [-.022, TOP + .0]], .0, .004, [], .0008)]);

  // ── the dial: a painted tin plate over the hole of the board, its three arbor holes punched through, the numbers and the minute ring printed on it ──
  const ZD = FZ + .006, HOLES = [[-.043, -.047, .0072], [.043, -.047, .0072], [0, 0, .0046]];
  add('dial plate', tinB, [slab(.1555, ZD - .001, ZD + .002, HOLES.map(([x, y, r]) => new THREE.Path().absarc(x, y, r, 0, PI * 2, true)), .0004, 64)]);
  { const R = .153, d = paper('dial', 2 * R, 2 * R, 0, 0, ZD + .0024, 1024, (c, w, h, Rn) => { const k = w / 2 / R; c.translate(w / 2, w / 2); c.fillStyle = '#cbc0a2'; c.beginPath(); c.arc(0, 0, w / 2, 0, 2 * PI); c.fill(); c.save(); c.clip(); c.translate(-w / 2, -w / 2); used(c, w, w, Rn, { stains: 34, a: .13, scratches: 70 }); c.restore(); c.strokeStyle = c.fillStyle = '#17171a'; c.lineWidth = 2.4; for (const r of [.1455, .1385]) { c.beginPath(); c.arc(0, 0, r * k, 0, 2 * PI); c.stroke(); }
      for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * PI / 30); c.fillRect(-(i % 5 ? 1.4 : 4), -.1455 * k, i % 5 ? 2.8 : 8, .007 * k); c.restore(); }
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { c.save(); c.rotate(i * PI / 6); c.translate(0, -.116 * k); if (i > 3 && i < 9) c.rotate(PI); c.scale(.72, 1); c.font = `700 ${.036 * k}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); });
      c.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of HOLES) { c.beginPath(); c.arc(x * k, -y * k, r * k, 0, 2 * PI); c.fill(); } });
    inner.add(d); }
  const drawn = { dial: 'the painted face of the tin dial' };

  // ── the bezel: a brass ring with the glass, hinged on the right ──
  const BX = .176, BZ = FZ + .022, ZF = FZ + .016, bez = part('bezel', BX, 0, BZ);
  { const z = ZF - BZ + .0004, ring = turnedRing([[.1525, z], [.1715, z], [.1725, z + .0055], [.170, z + .0092], [.165, z + .0098], [.160, z + .0076], [.155, z + .0084], [.1525, z + .0045], [.1525, z]], 200); add('', brass, [ring.translate(-BX, 0, 0), ...[-1, 1].map(s => new THREE.CylinderGeometry(.0035, .0035, .026, 12).translate(0, s * .035, -.0018)), BOX(.014, .02, .004, -2 * BX + .002, 0, -.0035), ROLL(.0046, .008, -BX - .1675, 0, .002, 16), ROLL(.0062, .003, -BX - .1675, 0, .0068, 16)], bez); add('', glass, [ROLL(.1535, .0018, -BX, 0, ZF + .0078 - BZ, 64)], bez); }

  // ── the hands on their arbors: the hour hand under, the minute hand over it, a brass nut; the two winding squares stand in their holes, each on the arbor of its spring barrel ──
  const hz = ZD + .0024, hour = part('hour hand', 0, 0, hz), minute = part('minute hand', 0, 0, hz);
  add('', blued, [...hand('spade', .088, .0065, .0012, .0035), ROLL(.0085, .0025, 0, 0, .0042, 24)], hour); add('', blued, [...hand('spade', .134, .005, .0012, .0065), ROLL(.0065, .0025, 0, 0, .0072, 24)], minute); add('', brass, [ROLL(.0042, .0035, 0, 0, .0100, 18, .0025)], minute); add('hand arbor', steel, [ROLL(.0022, .07, 0, 0, hz - .022, 12)]);
  const WZ = .046, squares = [-1, 1].map(s => { const n = `winding square ${s < 0 ? 1 : 2}`, g = part(n, s * .043, -.047, hz); add('', steel, [BOX(.0048, .0048, .007, 0, 0, ZD - .0015 - hz), ROLL(.0028, hz - .03, 0, 0, -(hz - .03) / 2 - .003, 14)], g); add('', dull, [gear(.022, 40, .0024).translate(0, 0, WZ - hz)], g); add('', steel, [gear(.0095, 22, .0022, 0).translate(0, 0, .0724 - hz)], g); add('winding hole rims', brass, [new THREE.TorusGeometry(.0082, .0013, 24, 96).translate(s * .043, -.047, hz + .0002)]); return g; });

  // ── inside: the movement between its two brass plates (train, two spring barrels, escapement and crutch), the wire gong, the pendulum, a paper label, the key on its hook ──
  const centre = part('centre wheel', 0, 0, .042), third = part('third wheel', -.024, .022, .056), esc = part('escape wheel', 0, .030, .0752), anch = part('anchor', 0, .030 + 1.35 * .016, .0752);
  add('', dull, [gear(.024, 48, .0022), gear(.006, 10, .007, 0).translate(0, 0, .004)], centre); add('', dull, [gear(.018, 36, .002), gear(.005, 8, .007, 0).translate(0, 0, -.007)], third);
  add('', brass, [escapeWheel(.016, 30, .0014), ROLL(.0028, .005, 0, 0, .0006, 12)], esc); add('', steel, [anchor(.016, .0016).translate(0, 0, .0016), ROLL(.0016, .034, 0, 0, -.015, 8), BOX(.0016, .12, .0016, 0, -.06, -.0312), BOX(.007, .0016, .006, 0, -.12, -.028)], anch);
  { const plate = (z) => slab([[-.066, -.078], [.066, -.078], [.066, .034], [.030, .062], [-.030, .062], [-.066, .034]], z, z + .0022, [new THREE.Path().absarc(-.043, -.047, .0034, 0, PI * 2, true), new THREE.Path().absarc(.043, -.047, .0034, 0, PI * 2, true), new THREE.Path().absarc(0, 0, .0028, 0, PI * 2, true), new THREE.Path().absarc(.030, -.010, .014, 0, PI * 2, true), new THREE.Path().absarc(-.030, -.010, .014, 0, PI * 2, true)], .0005);
    add('movement plates', dull, [plate(.022), plate(.0698), ...[[-.058, .026], [.058, .026], [-.058, -.070], [.058, -.070]].flatMap(([x, y]) => [ROLL(.0042, .048, x, y, .047, 14), ROLL(.0062, .003, x, y, .0734, 14)])]);
    add('mainsprings', blued, [-1, 1].flatMap(s => [spiral(.005, .0185, 6, .00065).translate(s * .043, -.047, .036), ROLL(.004, .012, s * .043, -.047, .036, 12)]));
    add('pendulum cock', brass, [BOX(.022, .008, .03, 0, PY + .006, .037), BOX(.006, .012, .004, 0, PY, PZ + .0035)]); }
  { const pts = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * 7 * PI, r = .046 - .0052 * a / PI; pts.push([.0 + r * Math.cos(a), -.185 + r * Math.sin(a), .024]); } const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); add('gong', steel, [new THREE.TubeGeometry(c, 260, .0016, 6), ROLL(.007, .016, pts.at(-1)[0], pts.at(-1)[1], .019, 16)]); }
  const pend = part('pendulum', 0, PY, PZ - .004); add('pendulum rod', oakIn, [BOX(.0065, ROD - .05, .0032, 0, -(ROD - .05) / 2 - .02, 0)], pend); add('', dull, [BOX(.0012, .022, .0008, 0, -.011, 0), ROLL(.004, .004, 0, 0, 0, 12), new THREE.CylinderGeometry(.0035, .0035, .008, 12).translate(0, -ROD - .044, 0)], pend); add('', own(S0.brass, { normalMap: null, roughnessMap: null, roughness: .55, color: '#a08a62' }), [new THREE.SphereGeometry(1, 40, 20).scale(.038, .038, .0085).translate(0, -ROD, 0)], pend); add('', steel, [new THREE.CylinderGeometry(.0013, .0013, .06, 8).translate(0, -ROD - .015, 0)], pend);
  { const m = paper('paper label', .11, .075, 0, -.29, .0114, 512, (c, w, h) => { c.fillStyle = '#e4d6b0'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#3a2d1c'; c.lineWidth = 3; c.strokeRect(12, 12, w - 24, h - 24); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, y, s] of [['EIGHT DAY', .24, 52], ['REGULATOR', .45, 62], ['Hang plumb. Wind once a week.', .68, 27], ['Move the minute hand only.', .82, 27]]) { c.font = `700 ${s}px Georgia, serif`; c.fillText(t, w / 2, h * y, w - 50); } }); inner.add(m); drawn['paper label'] = 'the paper label glued to the back board'; }
  const key = part('clock key', .074, -.5, .022);
  add('', brass, [ROLL(.0028, .004, 0, 0, 0, 14), new THREE.CylinderGeometry(.0026, .0026, .026, 12).translate(0, -.0165, 0), new THREE.CylinderGeometry(.0042, .0042, .014, 4).translate(0, -.036, 0), ...[-1, 1].map(s => new THREE.TorusGeometry(.0062, .0019, 8, 20).translate(s * .0079, -.002, 0)), new THREE.TorusGeometry(.0058, .0018, 8, 20).translate(0, .0052, 0)], key);
  add('key hook', steel, [ROLL(.0017, .016, .074, -.4938, .018, 10), ROLL(.0026, .0022, .074, -.4938, .027, 10)]);
  const fixed = { 'hanging plate': 'screwed to the case', 'winding hole rims': 'pressed into the dial', 'movement plates': 'screwed to the case', mainsprings: 'coiled inside the barrels', 'pendulum cock': 'screwed to the back plate', 'key hook': 'driven into the back board' };

  // ── the door of the drop: an oak frame with a pane, hinged on the right; the gilt word on the glass ──
  const LX = .107, LZ = FZ + .0255, y0 = DOOR.y0 - .014, y1 = DOOR.y1 + .014, door = part('pendulum door', LX, 0, LZ), f = [-.0145, 0], h = [-LX + DOOR.x0 + .004, -LX + DOOR.x1 - .004, DOOR.y0 + .004, DOOR.y1 - .004];
  add('', oak, [slab(rect(-2 * LX, 0, y0, y1), ...f, [rect(...h)], .0026)], door); add('', dull, [slab(rect(h[0] + .0005, h[1] - .0005, h[2] + .0005, h[3] - .0005), -.007, -.004, [rect(h[0] + .005, h[1] - .005, h[2] + .005, h[3] - .005)], .0008), ...[y0 + .045, y1 - .045].map(y => new THREE.CylinderGeometry(.003, .003, .026, 12).translate(0, y, -.0022)), ROLL(.0055, .009, -2 * LX + .009, (y0 + y1) / 2, .004, 18), ROLL(.003, .004, -2 * LX + .009, (y0 + y1) / 2, .0, 12)], door);
  add('', glass, [BOX(h[1] - h[0] - .002, h[3] - h[2] - .002, .0016, (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, -.0095)], door);
  if (lettering) { const m = paper('gilt lettering', .15, .028, (h[0] + h[1]) / 2, h[2] + .032, -.0084, 768, (c, w, q) => { c.clearRect(0, 0, w, q); c.font = `900 ${q * .8}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.strokeStyle = '#2a1c0c'; c.strokeText('REGULATOR', w / 2, q / 2 + 3, w * .94); c.fillStyle = '#d9ab4c'; c.fillText('REGULATOR', w / 2, q / 2 + 3, w * .94); }); door.add(m); drawn['gilt lettering'] = 'gold leaf on the back of the glass'; }

  // ── what moves ──
  const st = { time, swing: 0, open: {} }, opens = [], beat = 2 * PI * Math.sqrt(ROD / 9.81);
  const pose = () => { const o = st.open, h = st.time + (o['minute hand'] || 0), sw = Math.max(-1, Math.min(1, st.swing + (o.pendulum || 0)));
    hour.rotation.z = -h * PI / 6; minute.rotation.z = centre.rotation.z = -h * 2 * PI; third.rotation.z = h * 2 * PI * 8; esc.rotation.z = -Math.floor(h * 3600 / (beat / 2) + 1e-6) * PI / 30; anch.rotation.z = sw * 4.5 * RAD; pend.rotation.z = sw * 3.5 * RAD;
    bez.rotation.y = (o.bezel || 0) * 105 * RAD; door.rotation.y = (o['pendulum door'] || 0) * 105 * RAD; squares.forEach((g, i) => g.rotation.z = (o[`winding square ${i + 1}`] || 0) * 2 * PI); key.position.z = .022 + .03 * (o['clock key'] || 0); };
  const set = (p = {}) => { if (p.time != null) st.time = p.time; if (p.swing != null) st.swing = p.swing; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const S = p => p.map(v => v * scale), open = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k }, ...(o.name === 'pendulum' ? { swing: 0 } : {}) }), ...o });
  open({ name: 'bezel', kind: 'turn', at: 'end', motion: 'the glass in its ring swings open on its hinge', limits: { deg: [0, 105] }, axis: [0, 1, 0] });
  open({ name: 'pendulum door', kind: 'hinge', motion: 'swing', limits: { deg: [0, 105] }, axis: [0, 1, 0], outline: [[DOOR.x0, DOOR.y0, FZ + .01], [DOOR.x1, DOOR.y0, FZ + .01], [DOOR.x1, DOOR.y1, FZ + .01], [DOOR.x0, DOOR.y1, FZ + .01]].map(S), eye: S([-.03, -.37, .5]), inside: ['back board', 'pendulum', 'case walls', 'paper label', 'gong', 'clock key', 'mainsprings'] });
  open({ name: 'minute hand', kind: 'turn', at: 'end', motion: 'wheel', limits: { deg: [0, 360] }, axis: [0, 0, -1], linked: ['hour hand', 'centre wheel', 'third wheel', 'escape wheel'] });
  open({ name: 'pendulum', kind: 'turn', at: 'end', motion: 'swing', limits: { deg: [0, 3.5] }, min: 3, axis: [0, 0, 1], linked: ['anchor'] });
  for (const n of [1, 2]) open({ name: `winding square ${n}`, kind: 'turn', at: 'middle', motion: 'key', limits: { deg: [0, 360] }, axis: [0, 0, 1] });
  open({ name: 'clock key', kind: 'push', motion: 'slid off its hook', limits: { m: [0, .03 * scale] }, axis: [0, 0, 1] });
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const grips = [{ name: 'bezel catch', part: 'bezel', kind: 'knob', at: v(-.1675, 0, BZ + .0075) }, { name: 'door knob', part: 'pendulum door', kind: 'knob', at: v(LX - 2 * LX + .009, (y0 + y1) / 2, LZ + .009) }, { name: 'clock key bow', part: 'clock key', kind: 'pull', at: v(.074, -.5, .022) }, { name: 'winding square', part: 'winding square 2', kind: 'knob', at: v(.043, -.047, hz + .006) }, { name: 'pendulum bob', part: 'pendulum', kind: 'pull', at: v(0, PY - ROD, PZ) }];
  const api = { group, set, opens, sections: [{ name: 'clock case', box: [[-A, BOT, .011], [A, TOP, FZ]].map(S), eye: S([.07, -.33, .066]), parts: ['back board', 'case walls', 'pendulum', 'gong', 'paper label', 'movement plates', 'pendulum door', 'drop front', 'clock key', 'key hook', 'dial plate', 'mainsprings', 'escape wheel', 'anchor', 'centre wheel', 'pendulum cock', 'octagon board'] }], fixed, drawn, grips,
    tick: (t, hours = time) => set({ time: hours + t / 3600, swing: Math.sin(t * 2 * PI / beat) }), dims: { W: DIM.W * scale, H: DIM.H * scale, D: DIM.D * scale, beat }, anchors: { dial: v(0, 0, DIM.D), pendulum: v(0, PY - ROD, PZ), nail: v(0, TOP - .01, 0) },
    walk: { for: .9, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  pose(); return api;
}

// the full-model walk: the whole clock, close to the dial as the bezel opens, down to the door, a look up into the case. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'dial and case', keys: [[0, -.42, .1, 1.25, 0, -.17, .05, 42], [1.4, -.26, .06, .95, 0, -.1, .08, 40], [2.8, -.17, -.04, .74, 0, -.1, .1, 40], [4.4, -.12, -.09, .64, 0, -.12, .1, 42], [5.8, -.08, -.18, .56, 0, -.23, .08, 46], [7.2, -.09, -.33, .46, 0, -.37, .06, 46], [8.8, -.05, -.42, .33, .005, -.34, .03, 52], [10.4, -.01, -.5, .23, .005, -.24, .03, 60]] }],
  at: { bezel: 1.5, 'minute hand': 2.7, 'winding square 1': 3.6, 'winding square 2': 4.3, 'pendulum door': 5.6, 'clock key': 6.8, pendulum: 8.0 } };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { bezel: 0, 'pendulum door': 0, 'clock key': 0 };
  return stage(ctx, K, { kind: 'wall', views: [{ pos: [-.50, -.06, 1.30], look: [0, -.17, .06], fov: 40, set: { time: 10.15, swing: .6, open: shut } }, { pos: [-.24, .10, .56], look: [.02, -.02, .10], fov: 38, set: { time: 10.15, swing: 0, open: { ...shut, bezel: .9 } } },
    { pos: [-.30, -.34, .66], look: [.01, -.37, .06], fov: 40, set: { swing: -.8, open: { ...shut, 'pendulum door': .95 } } }, { pos: [-.04, -.56, .29], look: [.0, -.14, .03], fov: 60, set: { swing: .5, open: { ...shut, 'pendulum door': 1 } } }] });
}
