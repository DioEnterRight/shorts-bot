// props/schoolhouse_clock.js (Cons & Coins, on the Segment Zero engine): a long-drop octagon WALL CLOCK of the Ansonia "Regulator A" type (schools, offices, stations, shops), whole:
// oak case with a hinged brass bezel, a painted tin dial, two hands that run together, a hinged glass door in the drop, and behind them the movement, the gong and the pendulum.
// Built to sz/ours/MODEL_STANDARD.md section 0. Facts and what is assumed: sz/ours/models/proof/schoolhouse_clock/rounds.md. No maker's name is drawn.
// Units: metres. The wall is the plane z = 0, +Z = into the room, the origin is the middle of the dial (hang it at about 2.1 m). Height .813, width .4445, depth .14.
//   const K = build(ctx, { scale = 1, time = 10.15, lettering = true }) → { group, set, opens, sections, fixed, drawn, dims, anchors, walk, tick }
//   K.set({ time: hours (3.5 = half past three), swing: -1..1, open: { '<opening>': 0..1 } })   only the passed fields change; a pure function of its arguments
//   K.tick(t, hours) = the clock running at film time t: hands, and the pendulum beating as its length makes it (about 1.3 s there and back)
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
const { THREE, G } = M;
const PI = Math.PI, RAD = PI / 180, V2 = (x, y) => new THREE.Vector2(x, y);
export const DIM = { W: .4445, H: .813, D: .14, DIAL: .1524 };
const A = DIM.W / 2, TOP = A, BOT = TOP - DIM.H, T8 = Math.tan(PI / 8), DW = .135, DN = .062;   // octagon: half its width; drop: half its width, half the width of its foot
const FZ = .085, PZ = .05, PY = -.03, ROD = .385;   // the front of the case walls; the pendulum's plane, its hanging point and length
const DOOR = { x0: -.093, x1: .093, y0: -.508, y1: -.262 };   // the hole in the front of the drop
const oct = a => { const t = a * T8; return [[t, a], [a, t], [a, -t], [t, -a], [-t, -a], [-a, -t], [-a, t], [-t, a]]; };
// the case seen from the front: the octagon and the drop as one outline, i inside the outer face
const outline = i => { const a = A - .016 - i, t = a * T8, w = DW - i, yb = BOT + .075 + i * .4, yc = BOT + i, y = -(a + t - w); return [[t, a], [a, t], [a, -t], [w, y], [w, yb], [DN - i * .4, yc], [-DN + i * .4, yc], [-w, yb], [-w, y], [-a, -t], [-a, t], [-t, a]]; };
const slab = (pts, z0, z1, holes = [], seg = 40) => { const o = pts.map(p => V2(...p)), s = new THREE.Shape(THREE.ShapeUtils.isClockWise(o) ? o.reverse() : o);   // counter-clockwise: only then does ExtrudeGeometry turn the holes the right way
  for (const h of holes) s.holes.push(Array.isArray(h) ? new THREE.Path(h.map(p => V2(...p))) : new THREE.Path().absarc(0, 0, h, 0, PI * 2, true)); return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg }).translate(0, 0, z0); };
const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], BOX = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), ROLL = (r, h, x, y, z, s = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s).rotateX(PI / 2).translate(x, y, z);

export async function build(ctx, { scale = 1, time = 10.15, lettering = true, parent = null } = {}) {
  await Lt.ready();
  const group = new THREE.Group(); group.name = 'schoolhouse clock'; const inner = new THREE.Group(); inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const oak = M.wood({ col: '#b07a3e', boards: 3, tile: .5, worn: .06, gap: .004, seed: 11 }), oakIn = M.timber('#7d5630'), brass = M.brass(.22), dull = M.brass(.45), steel = M.steel(.35), blued = M.paint('#141a26', { rough: .28, coat: .8 }), tinB = M.matte('#8d8a80', .6),
    glass = M.memo('clock glass', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#dfe9ea', roughness: .04, clearcoat: 1, transparent: true, opacity: .14, depthWrite: false, envMapIntensity: 1.3 })));
  const add = (n, mat, geos, par = inner) => { const g = G.merge(geos); if (mat === oak || mat === oakIn) G.boxUV(g); const m = new THREE.Mesh(g, mat); m.name = n; m.castShadow = mat !== glass; m.receiveShadow = true; if (mat === glass) m.renderOrder = 2; par.add(m); return m; };
  const part = (n, x, y, z) => { const g = new THREE.Group(); g.name = n; g.position.set(x, y, z); inner.add(g); return g; };
  const paper = (n, w, h, x, y, z, px, draw) => { const cv = Lt.canvas(px, Math.round(px * h / w)); draw(cv.getContext('2d'), cv.width, cv.height); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y, z), new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .6, transparent: true, alphaTest: .4 })); m.name = n; m.receiveShadow = true; return m; };

  // ── the case: a back board, walls 12 mm thick, the octagon board with its moulding, the front of the drop round its door ──
  add('back board', oakIn, [slab(outline(.004), 0, .011)]);
  add('case walls', oak, [slab(outline(0), .001, FZ, [outline(.012)])]);
  add('octagon board', oak, [slab(oct(A), FZ, FZ + .016, [.149], 64)]);
  { const g = []; for (const [r0, r1, z] of [[A - .001, A - .017, .007], [A - .017, A - .026, .003]]) g.push(slab(oct(r0), FZ + .016, FZ + .016 + z, [oct(r1)])); add('octagon moulding', oak, g); }
  { const y = -.175, w = DW + .004, yb = BOT + .073, h = rect(DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1); add('drop front', oak, [slab([[w, y], [-w, y], [-w, yb], [-DN - .003, BOT], [DN + .003, BOT], [w, yb]].reverse(), FZ - .001, FZ + .01, [h])]); }
  add('hanging plate', steel, [slab([[-.022, TOP - .028], [.022, TOP - .028], [.022, TOP + .0], [-.022, TOP + .0]], .0, .004, [])]);

  // ── the dial: a painted tin plate over the hole of the board, the numbers and the minute ring printed on it ──
  const ZD = FZ + .0165; add('dial plate', tinB, [ROLL(.158, .003, 0, 0, ZD + .0005, 64)]);
  { const R = .153, d = paper('dial', 2 * R, 2 * R, 0, 0, ZD + .0024, 1024, (c, w) => { const k = w / 2 / R; c.translate(w / 2, w / 2); c.fillStyle = '#f3ecd9'; c.beginPath(); c.arc(0, 0, w / 2, 0, 2 * PI); c.fill(); c.strokeStyle = c.fillStyle = '#17171a'; c.lineWidth = 2.4; for (const r of [.1455, .1385]) { c.beginPath(); c.arc(0, 0, r * k, 0, 2 * PI); c.stroke(); }
      for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * PI / 30); c.fillRect(-(i % 5 ? 1.4 : 4), -.1455 * k, i % 5 ? 2.8 : 8, .007 * k); c.restore(); }
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { c.save(); c.rotate(i * PI / 6); c.translate(0, -.116 * k); c.scale(.72, 1); c.font = `700 ${.036 * k}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); }); });
    inner.add(d); }
  const drawn = { dial: 'the painted face of the tin dial' };

  // ── the bezel: a brass ring with the glass, hinged on the right ──
  const BX = .176, BZ = DIM.D - .001, bez = part('bezel', BX, 0, BZ);
  { const z = ZD + .0032 - BZ, ring = G.lathe([[.1525, z], [.1715, z], [.1725, z + .008], [.168, -.006], [.161, 0], [.155, -.004], [.1525, -.012], [.1525, z]], 72).rotateX(PI / 2).scale(1, 1, 1); add('', brass, [ring.translate(-BX, 0, 0), ...[-1, 1].map(s => new THREE.CylinderGeometry(.0035, .0035, .026, 12).translate(0, s * .035, -.003)), BOX(.014, .02, .004, -2 * BX + .002, 0, -.016)], bez); add('', glass, [ROLL(.1535, .0018, -BX, 0, -.0125, 64)], bez); }

  // ── the hands on their arbors: the hour hand under, the minute hand over it, a brass nut; two winding squares in the dial ──
  const hz = ZD + .0024, hour = part('hour hand', 0, 0, hz), minute = part('minute hand', 0, 0, hz);
  const spade = (L, w, z) => { const s = new THREE.Shape(); s.moveTo(-.0022, -.012); s.lineTo(-w * .32, L * .56); s.quadraticCurveTo(-w * 1.5, L * .7, 0, L * .86); s.quadraticCurveTo(w * 1.5, L * .7, w * .32, L * .56); s.lineTo(.0022, -.012); s.closePath(); return [new THREE.ExtrudeGeometry(s, { depth: .0012, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z), slab([[-.0012, L * .82], [.0012, L * .82], [.0006, L], [-.0006, L]], z, z + .0012)]; };
  add('', blued, [...spade(.088, .0065, .0055), ROLL(.0085, .0035, 0, 0, .0055, 24)], hour); add('', blued, [...spade(.134, .005, .0105), ROLL(.0065, .0035, 0, 0, .0105, 24)], minute); add('', brass, [ROLL(.0042, .005, 0, 0, .0148, 18, .0025)], minute); add('hand arbor', steel, [ROLL(.0022, .012, 0, 0, hz + .006, 12)]);
  for (const s of [-1, 1]) { const n = `winding square ${s < 0 ? 1 : 2}`, g = part(n, s * .043, -.047, hz); add('', steel, [BOX(.0048, .0048, .009, 0, 0, .0035)], g); add('winding hole rims', brass, [new THREE.TorusGeometry(.0065, .0014, 8, 24).translate(s * .043, -.047, hz + .0004)]); add('winding holes', M.matte('#101012'), [ROLL(.0055, .0006, s * .043, -.047, hz + .0002, 20)]); }

  // ── inside: the movement between its two brass plates, the wire gong, the pendulum, a paper label, the key on its hook ──
  { const p = (r, t, x, y, z, teeth) => { const s = new THREE.Shape(), n = teeth * 2; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, q = i % 2 ? r : r * .92; for (const d of [-.3, .3]) { const b = a + d * PI / n; i || d > 0 ? s.lineTo(q * Math.cos(b), q * Math.sin(b)) : s.moveTo(q * Math.cos(b), q * Math.sin(b)); } } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(x, y, z); };
    add('movement', dull, [BOX(.13, .13, .0022, 0, -.01, .022), BOX(.13, .13, .0022, 0, -.01, .072), ...[[-.058, .048], [.058, .048], [-.058, -.068], [.058, -.068]].map(([x, y]) => ROLL(.004, .05, x, y, .047, 12)), p(.03, .002, -.043, -.047, .033, 40), p(.03, .002, .043, -.047, .033, 40), p(.024, .002, -.012, -.02, .0385, 32), p(.022, .002, .018, .004, .0385, 30), p(.018, .002, 0, .03, .0565, 24)]);
    add('mainsprings', blued, [-1, 1].map(s => ROLL(.021, .012, s * .043, -.047, .046, 36))); }
  { const pts = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * 7 * PI, r = .046 - .0052 * a / PI; pts.push([.0 + r * Math.cos(a), -.185 + r * Math.sin(a), .024]); } const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); add('gong', steel, [new THREE.TubeGeometry(c, 260, .0016, 6), ROLL(.007, .016, pts.at(-1)[0], pts.at(-1)[1], .019, 16)]); }
  const pend = part('pendulum', 0, PY, PZ); add('', dull, [BOX(.0016, ROD - .03, .003, 0, -(ROD - .03) / 2, 0), ROLL(.004, .009, 0, 0, 0, 12), new THREE.CylinderGeometry(.0035, .0035, .008, 12).translate(0, -ROD - .044, 0)], pend); add('', brass, [new THREE.SphereGeometry(1, 40, 20).scale(.038, .038, .0085).translate(0, -ROD, 0)], pend); add('', steel, [new THREE.CylinderGeometry(.0013, .0013, .06, 8).translate(0, -ROD - .015, 0)], pend);
  { const m = paper('paper label', .11, .075, 0, -.29, .0114, 512, (c, w, h) => { c.fillStyle = '#e4d6b0'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#3a2d1c'; c.lineWidth = 3; c.strokeRect(12, 12, w - 24, h - 24); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, y, s] of [['EIGHT DAY', .24, 52], ['REGULATOR', .45, 62], ['Hang plumb. Wind once a week.', .68, 27], ['Move the minute hand only.', .82, 27]]) { c.font = `700 ${s}px Georgia, serif`; c.fillText(t, w / 2, h * y, w - 50); } }); inner.add(m); drawn['paper label'] = 'the paper label glued to the back board'; }
  add('clock key', brass, [ROLL(.0026, .02, .074, -.5, .021, 12), new THREE.CylinderGeometry(.0032, .0032, .034, 12).translate(.074, -.522, .025), ...[-1, 1].map(s => new THREE.TorusGeometry(.0068, .0019, 8, 20).translate(.074 + s * .0068, -.505, .025))]);
  const fixed = { 'clock key': 'hangs loose on its hook, a hand prop when a story needs one', movement: 'the running train, hidden behind the dial', 'winding hole rims': 'pressed into the dial', 'winding holes': 'the holes themselves' };

  // ── the door of the drop: an oak frame with a pane, hinged on the right; the gilt word on the glass ──
  const LX = .107, LZ = FZ + .0255, y0 = DOOR.y0 - .014, y1 = DOOR.y1 + .014, door = part('pendulum door', LX, 0, LZ), f = [-.0145, 0], h = [-LX + DOOR.x0 + .004, -LX + DOOR.x1 - .004, DOOR.y0 + .004, DOOR.y1 - .004];
  add('', oak, [slab(rect(-2 * LX, 0, y0, y1), ...f, [rect(...h)])], door); add('', dull, [slab(rect(h[0] + .0005, h[1] - .0005, h[2] + .0005, h[3] - .0005), -.007, -.004, [rect(h[0] + .005, h[1] - .005, h[2] + .005, h[3] - .005)]), ...[y0 + .045, y1 - .045].map(y => new THREE.CylinderGeometry(.003, .003, .026, 12).translate(0, y, -.0022)), ROLL(.0055, .009, -2 * LX + .009, (y0 + y1) / 2, .004, 18), ROLL(.003, .004, -2 * LX + .009, (y0 + y1) / 2, .0, 12)], door);
  add('', glass, [BOX(h[1] - h[0] - .002, h[3] - h[2] - .002, .0016, (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, -.0095)], door);
  if (lettering) { const m = paper('gilt lettering', .15, .028, (h[0] + h[1]) / 2, h[2] + .032, -.0084, 768, (c, w, q) => { c.clearRect(0, 0, w, q); c.font = `900 ${q * .8}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.strokeStyle = '#2a1c0c'; c.strokeText('REGULATOR', w / 2, q / 2 + 3, w * .94); c.fillStyle = '#d9ab4c'; c.fillText('REGULATOR', w / 2, q / 2 + 3, w * .94); }); door.add(m); drawn['gilt lettering'] = 'gold leaf on the back of the glass'; }

  // ── what moves ──
  const st = { time, swing: 0, open: {} }, opens = [];
  const pose = () => { const o = st.open, h = st.time + (o['minute hand'] || 0); hour.rotation.z = -h * PI / 6; minute.rotation.z = -h * 2 * PI; bez.rotation.y = (o.bezel || 0) * 105 * RAD; door.rotation.y = (o['pendulum door'] || 0) * 105 * RAD; pend.rotation.z = Math.max(-1, Math.min(1, st.swing + (o.pendulum || 0))) * 3.5 * RAD; for (const n of [1, 2]) inner.getObjectByName(`winding square ${n}`).rotation.z = (o[`winding square ${n}`] || 0) * 2 * PI; };
  const set = (p = {}) => { if (p.time != null) st.time = p.time; if (p.swing != null) st.swing = p.swing; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const S = p => p.map(v => v * scale), open = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  { const w = .094, q = .118, z = BZ - .012; open({ name: 'bezel', kind: 'hinge', motion: 'swing', limits: { deg: [0, 105] }, axis: [0, 1, 0], outline: [[-w, -q, z], [w, -q, z], [w, q, z], [-w, q, z]].map(S), eye: S([-.05, .02, .55]), inside: ['dial', 'hour hand', 'minute hand', 'winding square 1', 'winding square 2', 'dial plate'] }); }
  open({ name: 'pendulum door', kind: 'hinge', motion: 'swing', limits: { deg: [0, 105] }, axis: [0, 1, 0], outline: [[DOOR.x0, DOOR.y0, FZ + .01], [DOOR.x1, DOOR.y0, FZ + .01], [DOOR.x1, DOOR.y1, FZ + .01], [DOOR.x0, DOOR.y1, FZ + .01]].map(S), eye: S([-.03, -.37, .5]), inside: ['back board', 'pendulum', 'case walls', 'paper label', 'gong', 'clock key', 'movement'] });
  open({ name: 'minute hand', kind: 'turn', at: 'end', motion: 'wheel', limits: { deg: [0, 360] }, axis: [0, 0, -1], linked: ['hour hand'] });
  open({ name: 'pendulum', kind: 'turn', at: 'end', motion: 'swing', limits: { deg: [0, 3.5] }, min: 3, axis: [0, 0, 1] });
  for (const n of [1, 2]) open({ name: `winding square ${n}`, kind: 'turn', at: 'middle', motion: 'key', limits: { deg: [0, 360] }, axis: [0, 0, 1] });
  const beat = 2 * PI * Math.sqrt(ROD / 9.81), v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [{ name: 'clock case', box: [[-A, BOT, .011], [A, TOP, FZ]].map(S), eye: S([.07, -.33, .066]), parts: ['back board', 'case walls', 'pendulum', 'gong', 'paper label', 'movement', 'pendulum door', 'drop front', 'clock key', 'dial plate', 'mainsprings', 'octagon board'] }], fixed, drawn, grips: [],
    tick: (t, hours = time) => set({ time: hours + t / 3600, swing: Math.sin(t * 2 * PI / beat) }), dims: { W: DIM.W * scale, H: DIM.H * scale, D: DIM.D * scale, beat }, anchors: { dial: v(0, 0, DIM.D), pendulum: v(0, PY - ROD, PZ), nail: v(0, TOP - .01, 0) },
    walk: { for: .9, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  pose(); return api;
}

// the full-model walk: the whole clock, close to the dial as the bezel opens, down to the door, a look up into the case. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'dial and case', keys: [[0, -.42, .1, 1.25, 0, -.17, .05, 42], [1.4, -.26, .06, .95, 0, -.1, .08, 40], [2.8, -.17, -.04, .74, 0, -.1, .1, 40], [4.4, -.12, -.09, .64, 0, -.12, .1, 42], [5.8, -.08, -.18, .56, 0, -.23, .08, 46], [7.2, -.09, -.33, .46, 0, -.37, .06, 46], [8.8, -.05, -.42, .33, .005, -.34, .03, 52], [10.4, -.01, -.5, .23, .005, -.24, .03, 60]] }],
  at: { bezel: 1.5, 'minute hand': 2.7, 'winding square 1': 3.6, 'winding square 2': 4.3, 'pendulum door': 6, pendulum: 7.4 } };

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), K = await build(ctx, { parent: ctx.scene }); K.group.position.set(0, .7, 0);
  const wallM = M.matte('#c9c2ae', .95), back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, .05).translate(0, .8, -.026), wallM); back.receiveShadow = true; ctx.scene.add(back);
  const box = new THREE.Box3().setFromObject(K.group), none = Object.fromEntries(K.opens.map(o => [o.name, 0])), views = [{ pos: [-.2, .78, .62], look: [0, .69, .08], fov: 38 }, { pos: [-.22, .36, .55], look: [0, .34, .05], fov: 44 }, { pos: [-.02, .17, .3], look: [0, .45, .04], fov: 58 }];
  const S = await showcase(ctx, K.group, { front: 'z', box, groundY: 0, state: 'studio', figure: false, strip: [], views });
  return { ...S, model: K.group, api: K, update(t) { S.update(t); const i = Math.floor(t + 1e-6); K.set({ swing: i === 5 ? .8 : 0, open: { ...none, bezel: i === 4 ? 1 : 0, 'pendulum door': i > 4 ? 1 : 0 } }); } };
}
