// props/h4_watch_cushion.js (Cons & Coins, on the Segment Zero engine): John Harrison's fourth timekeeper of 1759, the big silver pair-cased watch that found the longitude, on a red velvet cushion: white enamel dial
// with black scroll work, centre seconds; the watch lifts off the cushion and out of its outer case, its glass swings open, the movement swings out. The works are props/watch_works.js (one set for our watches).
// Facts and what is assumed: sz/ours/models/proof/h4_watch_cushion/rounds.md. No signature or maker's name is drawn.
// Units: metres, y = 0 underneath, +Z = the viewer. Cushion 22 cm square; the watch 13 cm across.
//   const K = await build(ctx, { parent, scale = 1, time = 10.15 }) → { group, set, opens, dims, anchors, walk, grips, tick }
//   K.set({ time: hours, seconds: 0..60, beat: -1..1, open: { '<opening>': 0..1 } })
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { kit, own, clamp, measure } from './hand_kit.js';
import { watch } from './watch_works.js';
import { worn } from './clock_works.js';

export const DIM = { R: .065, T: .060, RD: .051, CUSHION: .22, HIGH: .058 };
const PI = Math.PI, sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const { R, T, CUSHION: CW, HIGH } = DIM, SINK = .008, Y0 = HIGH - SINK, AT = .012;   // the watch's back rests here, a little towards the viewer of the cushion's middle

export async function build(ctx, { parent = null, scale = 1, time = 10.15 } = {}) {
  const S = await kit(ctx), group = new THREE.Group(), inner = new THREE.Group(); group.name = inner.name = 'timekeeper on its cushion'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const velvet = new THREE.MeshPhysicalMaterial({ color: '#3c070d', roughness: .95, sheen: .8, sheenRoughness: .38, sheenColor: new THREE.Color('#8e2832'), envMapIntensity: .45, normalMap: S.cotton.normalMap, normalScale: new THREE.Vector2(1.1, 1.1) }),
    cord = own(S.brass, { color: '#a9813a', roughness: .62 });

  // ── the cushion: two stuffed faces sewn at the edge, the watch's hollow pressed into the upper one, a twisted cord round the seam, a tassel at each corner ──
  const cushion = new THREE.Group(); cushion.name = 'cushion'; inner.add(cushion);
  const H2 = CW / 2, SEAM = .020, pinch = (u, v) => [u * (1 - .045 * (1 - v * v)), v * (1 - .045 * (1 - u * u))];
  const hollow = (x, z) => { const d = Math.hypot(x, z - AT); return SINK * (1 - sst(R * .80, R * 1.30, d)); };
  for (const top of [true, false]) {
    const n = 64, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), [a, b] = pinch(u, v), x = a * H2, z = -b * H2, f = Math.sqrt(Math.max(0, 1 - u ** 4)) * Math.sqrt(Math.max(0, 1 - v ** 4)), crease = .0016 * Math.sin(u * 17 + v * 5) * Math.sin(v * 13) * f * (1 - f);
      const y = top ? SEAM + (HIGH - SEAM) * Math.pow(f, .55) + crease - hollow(x, z) : SEAM - SEAM * Math.pow(f, .4) + .0002;
      p.setXYZ(i, x, y, z); uv.setXY(i, x / .12, z / .12); }
    if (!top) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, velvet); m.name = top ? 'cushion face' : 'cushion underside'; m.castShadow = m.receiveShadow = true; cushion.add(m); }
  { const pts = []; for (const [ax, sg] of [['x', -1], ['z', 1], ['x', 1], ['z', -1]]) for (let i = 0; i < 24; i++) { const t = i / 24 * 2 - 1;
        const u = ax === 'x' ? (sg < 0 ? t : -t) : (sg > 0 ? 1 : -1), v = ax === 'x' ? sg : (sg > 0 ? t : -t), [a, b] = pinch(u, v); pts.push(new THREE.Vector3(a * H2, SEAM, -b * H2)); }
    const path = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    for (const ph of [0, PI]) { const tw = []; for (let i = 0; i <= 900; i++) { const u = i / 900, c = path.getPointAt(u % 1), tg = path.getTangentAt(u % 1), side = new THREE.Vector3(-tg.z, 0, tg.x), a = u * 150 * PI + ph; tw.push(c.addScaledVector(side, Math.cos(a) * .0017).add(new THREE.Vector3(0, Math.sin(a) * .0017, 0))); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tw), 600, .0019, 6), cord); m.name = 'seam cord'; m.castShadow = true; cushion.add(m); } }
  { const g = []; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = sx * H2 * .995, z = sz * H2 * .995, a = Math.atan2(sz, sx);
      g.push(new THREE.SphereGeometry(.0085, 20, 14).translate(x, SEAM, z), new THREE.TorusGeometry(.0056, .0016, 8, 20).rotateY(-a + PI / 2).translate(x + sx * .0055, SEAM - .001, z + sz * .0055));
      for (let i = 0; i < 18; i++) { const q = i * 2.399963, r = .0013 + .0062 * Math.sqrt((i + .5) / 18), c = [new THREE.Vector3(x + sx * .006, SEAM - .001, z + sz * .006), new THREE.Vector3(x + sx * .019 + Math.cos(q) * r * .7, SEAM - .007 + Math.sin(q) * r * .5, z + sz * .019 + Math.sin(q) * r * .7), new THREE.Vector3(x + sx * .032 + Math.cos(q) * r, .0016 + Math.abs(Math.sin(q)) * r * .6, z + sz * .032 + Math.sin(q) * r)];
        g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 10, .00075, 5)); } }
    const m = new THREE.Mesh(M.G.merge(g.map(x => worn(x))), cord); m.name = 'tassels'; m.castShadow = true; cushion.add(m); }

  // ── the watch, lying face up in its hollow, twelve away from the viewer ──
  const lift = new THREE.Group(); lift.name = 'watch'; lift.position.set(0, Y0, AT); inner.add(lift);
  const W = watch(S, ctx, { R, T, rd: DIM.RD, dial: 'harrison', seconds: true });
  W.watch.name = 'watch body'; W.watch.rotation.x = -PI / 2; lift.add(W.watch);
  const L = p => new THREE.Vector3(p[0], p[2], -p[1]), v = (x, y, z) => new THREE.Vector3(x, z + Y0, -y + AT).multiplyScalar(scale), Sp = a => v(...a).toArray();
  const st = { time, seconds: 0, beat: 0, dial: 'harrison', open: {} };
  const set = (p = {}) => { for (const [n, q] of Object.entries(p)) if (n === 'open') Object.assign(st.open, q); else st[n] = q; W.pose(st); lift.position.y = Y0 + .012 * clamp(st.open.watch ?? 0); return api; };
  const opens = W.works.map(({ axis, limits, ...o }) => ({ source: 'A', part: o.name, axis: L(axis).toArray(), limits: limits.m ? { m: limits.m.map(x => x * scale) } : limits, set: q => set({ open: { [o.name]: q } }), ...o }));
  { const a = .034, z = T, eye = Sp([-.03, -.17, .30]); opens.push({ name: 'bezel', part: 'bezel', kind: 'hinge', source: 'A', motion: 'the glass in its ring swings open at nine', limits: { deg: [0, 105] }, axis: L([0, -1, 0]).toArray(), outline: [[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]].map(Sp), eye, inside: ['dial', 'hour hand', 'minute hand', 'seconds hand'], set: q => set({ open: { bezel: q } }) }); }
  opens.push({ name: 'watch', part: 'watch', kind: 'push', source: 'A', motion: 'raised out of its hollow, to be taken up', limits: { m: [0, .012 * scale] }, axis: [0, 1, 0], set: q => set({ open: { watch: q } }) });
  // the hand comes over from the clerk's side and from above. The bezel's thumb nail stands first: the pendant lies on the far side of a wide cushion, and a hand that starts for it passes under the velvet
  const grips = [...W.handles(v).reverse().map(g => ({ ...g, from: g.name === 'bow' ? [0, 1, 0] : [0, 1, 1] })), { name: 'case sides', part: 'outer case', kind: 'pull', at: v(-R, 0, T * .4) }, { name: 'cushion edge', part: 'cushion', kind: 'pull', at: new THREE.Vector3(H2 * .95, SEAM, 0).multiplyScalar(scale) }];
  const walk = { for: .9, legs: [
    { name: 'round the cushion', keys: [[0, .18, .34, .40, 0, .06, 0, 34], [2.5, -.06, .34, .30, 0, .075, 0, 32], [4.5, -.22, .30, .22, 0, .085, -.005, 34], [6.5, -.17, .40, .22, 0, .10, -.01, 36]] },
    { name: 'into the works', keys: [[6.5, -.17, .40, .22, 0, .10, -.01, 36], [8.5, 0, .43, .28, 0, .115, -.03, 34], [11, .12, .38, .32, 0, .12, -.035, 34], [13, .24, .36, .34, 0, .10, -.02, 36]] },
  ], at: { 'minute hand': .8, 'seconds hand': 1.6, bow: 2.6, bezel: 4.0, movement: 7.4, balance: 8.8, 'winding square': 9.7, regulator: 10.6, 'inner watch': 11.6, watch: 12.4 } };
  walk.legs = walk.legs.map(l => ({ ...l, keys: l.keys.map(q => [q[0], ...q.slice(1, 7).map(x => x * scale), q[7]]) }));
  const api = { group, set, opens, grips, walk, sections: [], plain: 'one small thing: no rooms', fixed: { ...W.fixed, 'seam cord': 'sewn round the cushion', tassels: 'sewn to the corners' }, drawn: W.drawn,
    tick: (t, hours = time) => set({ time: hours + t / 3600, seconds: t % 60, beat: Math.sin(t * 2 * PI * 2.5) }),
    anchors: { dial: v(0, 0, W.ZH), bow: v(0, W.yb + .008 * W.k, W.ZM) } };
  set({}); api.dims = measure(group); return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { bezel: 0, movement: 0, 'inner watch': 0, bow: 0, watch: 0 };
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [.14, .36, .40], look: [0, .045, -.005], fov: 34, set: { time: 10.15, seconds: 22, open: shut } }, { pos: [-.03, .31, .21], look: [0, .065, .002], fov: 30, set: { time: 1.83, seconds: 7, open: shut } },
    { pos: [-.24, .27, .26], look: [0, .075, -.008], fov: 34, set: { time: 10.15, open: { ...shut, bezel: 1, bow: 1 } } }, { pos: [.04, .38, .26], look: [0, .09, -.04], fov: 34, set: { open: { ...shut, movement: 1 } } }] });
}
