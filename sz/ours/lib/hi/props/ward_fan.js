// props/ward_fan.js (Cons & Coins, on the Segment Zero engine): an old Indian three-blade CEILING FAN of a ward, cream-white: canopy cup on the ceiling, down rod with its pin, the motor casing
// with a brass trim ring that turns with three cupped, pitched blades on their irons; dust on the upper faces and the leading edges. Shapes: sz/ours/blender/ward_fan.py.
// Facts: sz/ours/models/proof/ward_fan/rounds.md. Units: metres, y = 0 IS THE CEILING and the fan hangs below it, to -.49. Sweep 1.2.
//   const K = await build(ctx, { scale = 1 }) → { group, set, opens, …, dims, anchors, walk, plain }
//   K.set({ spin: turns, open: { fan: 0..1 } })   for a film: spin = time * turns per second
import * as THREE from 'three';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_fan_mesh.js';
import { kit, own, painted, weave, measure } from './ward_kit.js';

export async function build(ctx, { scale = 1, parent = null } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(); group.name = 'ward fan'; const inner = new THREE.Group(); inner.name = 'ward fan'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const cream = own(S.paint('#e6dfc4', { wear: .4, gloss: .7 }), { age: { uAgK: [.9, .6, .7, 1], uAgT: [.14, .3, 0, 0] } });
  // the blades: the same paint with the dust and fly spots of years, thicker toward the leading edge
  const dusty = painted(512, 1024, (c, w, h, R) => { c.fillStyle = '#ddd5ba'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { thread: 9, a: .012, stains: 60, stain: '128,104,66' });
    for (const x of [0, w]) { const g = c.createLinearGradient(x, 0, x ? w - 110 : 110, 0); g.addColorStop(0, 'rgba(84,68,46,.55)'); g.addColorStop(1, 'rgba(84,68,46,0)'); c.fillStyle = g; c.fillRect(x ? w - 110 : 0, 0, 110, h); }
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(70,54,36,${.12 + R() * .4})`; c.beginPath(); c.arc(R() * w, R() * h, .6 + R() * R() * 2.4, 0, 7); c.fill(); } }, [1 / .13, 1 / .44]);
  const blade = own(cream, { roughness: cream.roughness * 1.15 }, dusty);
  const mats = { cream, blade, trim: S.brass, steel: S.steel, slot: S.slot };
  const P = unpack(MESH, mats, inner), node = P.nodes;
  const st = { spin: 0, open: {} }, opens = [];
  const pose = () => { node['fan motor'].rotation.y = node['fan blades'].rotation.y = -(st.spin + (st.open.fan || 0)) * 2 * Math.PI; };
  const set = (p = {}) => { if (p.spin != null) { st.spin = p.spin; delete st.open.fan; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  opens.push({ name: 'fan', part: 'fan motor', kind: 'turn', at: 'middle', motion: 'wheel', source: 'A', limits: { deg: [0, 360] }, axis: [0, 1, 0], linked: ['fan blades'], seal: ['fan blades', 'blade irons'], set: k => set({ open: { fan: k } }) });
  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: {}, drawn: {}, plain: 'one thing of the hospital ward: no rooms', dims: measure(group),
    anchors: { ceiling: v(0, 0, 0), motor: v(0, -.40, 0), tip: v(0, -.455, .60) },
    walk: { for: 2.2, legs: [{ name: 'from below', keys: [[0, 1.05, -1.20, 1.25, 0, -.38, 0, 40], [3, .10, -1.35, 1.30, 0, -.40, 0, 38], [6, -.85, -.85, .85, 0, -.40, 0, 36]] }], at: { fan: 1.0 } } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  // the ceiling of the demo: the fan hangs from it
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6, .1, 5), new THREE.MeshStandardMaterial({ color: '#b9ac90', roughness: .95 })); roof.name = 'demo ceiling'; roof.position.set(0, .05, 1.9); roof.receiveShadow = true; ctx.scene.add(roof);
  return stage(ctx, K, { kind: 'wall', views: [
    { pos: [1.35, -1.55, 2.25], look: [0, -.28, 0], fov: 40, set: { spin: 0 } }, { pos: [.42, -.95, .72], look: [.02, -.40, .08], fov: 36, set: { spin: .09 } }, { pos: [-1.25, -.56, 1.05], look: [0, -.30, 0], fov: 36, set: { spin: .2 } }] });
}
