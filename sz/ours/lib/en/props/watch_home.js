// props/watch_home.js (Cons & Coins, on the Segment Zero engine): the eighteenth-century pair-cased POCKET WATCH of the longitude story, one watch with two dials as a setting: 'home' (white enamel: the time of the port
// left behind) and 'local' (silver: the time where the ship is, set by the noon sun). It lies on its back, twelve away from the viewer. The works are props/watch_works.js. Facts: sz/ours/models/proof/watch_home/rounds.md.
// Units: metres, y = 0 underneath, +Z = the viewer (six o'clock). 5.05 cm across the case. No maker's name is drawn.
//   const K = await build(ctx, { parent, scale = 1, dial = 'home', time = 10.15 }) → { group, set, opens, dims, anchors, walk, grips, tick }
//   K.set({ time: hours, dial: 'home' | 'local', beat: -1..1, open: { '<opening>': 0..1 } })
import * as THREE from 'three';
import { kit, clamp, measure } from './hand_kit.js';
import { watch } from './watch_works.js';

export const DIM = { R: .02525, T: .024, RD: .0185 };
const PI = Math.PI;
export async function build(ctx, { parent = null, scale = 1, dial = 'home', time = 10.15 } = {}) {
  const S = await kit(ctx), group = new THREE.Group(), inner = new THREE.Group(); group.name = inner.name = 'pocket watch'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const style = d => d === 'local' ? 'silver' : 'enamel';
  const W = watch(S, ctx, { R: DIM.R, T: DIM.T, rd: DIM.RD, dial: style(dial) }); W.addDial('silver'); W.addDial('enamel');
  // laid on its back: the face looks up, twelve towards -Z
  W.watch.rotation.x = -PI / 2; inner.add(W.watch);
  const L = p => new THREE.Vector3(p[0], p[2], -p[1]), v = (...a) => L(a).multiplyScalar(scale), Sp = a => v(...a).toArray();
  const st = { time, seconds: 0, beat: 0, dial: style(dial), open: {} };
  const set = (p = {}) => { for (const [n, q] of Object.entries(p)) if (n === 'open') Object.assign(st.open, q); else if (n === 'dial') st.dial = style(q); else st[n] = q; W.pose(st); return api; };
  const opens = W.works.map(({ axis, limits, ...o }) => ({ source: 'A', part: o.name, axis: L(axis).toArray(), limits: limits.m ? { m: limits.m.map(x => x * scale) } : limits, set: q => set({ open: { [o.name]: q } }), ...o }));
  { const a = .012, z = DIM.T, eye = Sp([-.01, -.07, .11]); opens.push({ name: 'bezel', part: 'bezel', kind: 'hinge', source: 'A', motion: 'the glass in its ring swings open at nine', limits: { deg: [0, 105] }, axis: L([0, -1, 0]).toArray(), outline: [[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]].map(Sp), eye, inside: ['dial', 'hour hand', 'minute hand'], set: q => set({ open: { bezel: q } }) }); }
  const grips = [{ name: 'case sides', part: 'outer case', kind: 'pull', at: v(-DIM.R, 0, DIM.T * .4) }, { name: 'bow', part: 'bow', kind: 'bar', at: v(0, W.yb + .0149 * W.k, W.ZM) }, { name: 'glass catch', part: 'bezel', kind: 'knob', at: v(W.ri, 0, W.ZH + .002) }, { name: 'winding square', part: 'winding square', kind: 'knob', at: v(-W.rm * .42, -W.rm * .2, DIM.T * .3) }];
  const walk = { for: .9, legs: [
    { name: 'round the watch', keys: [[0, .03, .09, .10, 0, .012, 0, 32], [2.5, -.02, .085, .07, 0, .014, 0, 30], [4.5, -.06, .075, .055, 0, .016, 0, 32], [6.5, -.045, .10, .055, 0, .018, -.004, 34]] },
    { name: 'into the works', keys: [[6.5, -.045, .10, .055, 0, .018, -.004, 34], [8.5, 0, .105, .070, 0, .026, -.012, 34], [11, .03, .095, .085, 0, .028, -.014, 34], [13, .055, .085, .09, 0, .02, -.01, 34]] },
  ], at: { 'minute hand': 1.0, bow: 2.4, bezel: 4.0, movement: 7.4, balance: 8.8, 'winding square': 9.8, regulator: 10.8, 'inner watch': 12 } };
  walk.legs = walk.legs.map(l => ({ ...l, keys: l.keys.map(q => [q[0], ...q.slice(1, 7).map(x => x * scale), q[7]]) }));
  const api = { group, set, opens, grips, walk, sections: [], plain: 'one small thing: no rooms', fixed: W.fixed, drawn: W.drawn,
    tick: (t, hours = time) => set({ time: hours + t / 3600, seconds: t % 60, beat: Math.sin(t * 2 * PI * 2.5) }),
    anchors: { dial: v(0, 0, W.ZH), bow: v(0, W.yb + .008 * W.k, W.ZM) } };
  set({}); api.dims = measure(group); return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { bezel: 0, movement: 0, 'inner watch': 0, bow: 0 };
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [.025, .115, .105], look: [0, .010, -.004], fov: 32, set: { dial: 'home', time: 10.15, open: shut } }, { pos: [-.02, .10, .07], look: [0, .014, -.003], fov: 32, set: { dial: 'local', time: 3.4, open: shut } },
    { pos: [-.075, .085, .085], look: [0, .020, -.006], fov: 34, set: { dial: 'home', time: 10.15, open: { ...shut, bezel: 1, bow: 1 } } }, { pos: [.012, .11, .085], look: [0, .022, -.016], fov: 34, set: { open: { ...shut, movement: 1 } } }] });
}
