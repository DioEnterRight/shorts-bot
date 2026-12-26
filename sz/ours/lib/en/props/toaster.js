// props/toaster.js (Cons & Coins, on the Segment Zero engine): a chromed two-slice pop-up TOASTER of about 1950 on a black bakelite foot, whole: bread carriage on its lever, mica cards wound with heating wire, guard wires,
// browning knob, crumb tray, cotton flex with its plug. Shapes: sz/ours/blender/toaster.py. Facts: sz/ours/models/proof/toaster/rounds.md. Takes the place of made/toaster. No maker's name is drawn.
// Units: metres, y = 0 underneath, +Z = the front, the lever is at +X. .27 x .20 x .22 (without the flex behind).
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors, walk }
//   K.set({ lever: 0..1, toast: 0..1, glow: 0..1, bread: true|false, open: { 'browning knob' | 'crumb tray': 0..1 } })
//   lever 1 = down, the bread is in; glow = the wires' heat (default: with the lever); toast = pale bread .. dark toast
import * as THREE from 'three';
import * as MESH from './toaster_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

export const DIM = { DROP: .042, TRAY: .10 };
// a crumb: pores of all sizes, a little darker towards the crust
const crumb = tone => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = tone ? '#e6d3a8' : '#a8a8a8'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { const x = R() * w, y = R() * h, r = .8 + R() * R() * R() * 13, a = R() * 3; c.fillStyle = tone ? `rgba(${R() < .75 ? '176,136,78' : '250,240,214'},${.14 + R() * .34})` : `rgba(${R() < .8 ? '40,40,40' : '230,230,230'},${.2 + R() * .45})`; c.beginPath(); c.ellipse(x, y, r * 1.4, r, a, 0, 7); c.fill(); }
  if (tone) used(c, w, h, R, { stains: 40, stain: '170,116,52', a: .12, scratches: 0 }); }, { repeat: [9, 9], data: !tone, seed: 31 });

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx), pores = crumb(false);
  const chrome = own(S.nickel, { color: '#dfe0df', roughness: .40, roughnessMap: null, normalMap: null, envMapIntensity: 1.35, age: { uAgK: [.12, .06, .25, 1], uAgT: [.03, .10, .08, 0] } });
  const crumbM = new THREE.MeshStandardMaterial({ map: crumb(true), bumpMap: pores, bumpScale: 2.2, roughness: .95, envMapIntensity: .6 }), crust = new THREE.MeshStandardMaterial({ color: '#7d5230', bumpMap: pores, bumpScale: 1.0, roughness: .72, envMapIntensity: .7 });
  const wire = new THREE.MeshStandardMaterial({ color: '#6b625b', roughness: .5, metalness: .7, emissive: new THREE.Color('#ff4a12'), emissiveIntensity: 0 });
  const mica = new THREE.MeshPhysicalMaterial({ color: '#a89368', roughness: .35, clearcoat: .6, clearcoatRoughness: .3, metalness: .1 });
  const weave = painted(256, 256, (c, w, h) => { c.fillStyle = '#4a2f1f'; c.fillRect(0, 0, w, h); for (let y = -w; y < h + w; y += 32) { c.strokeStyle = '#a5814f'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + w); c.stroke(); c.strokeStyle = '#1f130c'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, y + 14); c.lineTo(w, y + 14 + w); c.stroke(); } }, { repeat: [80, 80] });
  const mats = { chrome, steel: S.steel, bakelite: own(S.enamel_black, { color: '#17120f', roughness: .30, clearcoat: .7 }), rubber: S.rubber, tin: S.galvanized, mica, wire, crust, crumb: crumbM, ivory: S.celluloid, flex: new THREE.MeshStandardMaterial({ map: weave, roughness: .9 }), brass: S.brass, slot: S.slot };
  const pale = new THREE.Color('#ffffff'), dark = new THREE.Color('#7c4315'), cr0 = new THREE.Color('#7d5230'), cr1 = new THREE.Color('#3a2010');
  return thing('toaster', { MESH, mats, parent, scale, state: { toast: .1, glow: null, bread: true }, plain: 'one small machine: no rooms',
    moves: [{ name: 'lever', key: 'lever', m: DIM.DROP, axis: [0, -1, 0], motion: 'pressed down in its slot, springs up again', linked: ['bread carriage'] },
      { name: 'browning knob', key: 'browning', deg: 270, axis: [1, 0, 0], at: 'middle', motion: 'knob' },
      { name: 'crumb tray', key: 'tray', m: DIM.TRAY, axis: [-1, 0, 0], motion: 'drawn out at the side' }],
    after: (st, node, home, k) => { const d = k('lever'); node['bread carriage'].position.y = home['bread carriage'].y - DIM.DROP * d;
      for (const i of [1, 2]) node[`bread slice ${i}`].visible = !!st.bread;
      const g = st.glow ?? d; wire.emissiveIntensity = 3.2 * g * g; crumbM.color.copy(pale).lerp(dark, st.toast); crust.color.copy(cr0).lerp(cr1, st.toast); },
    grips: [{ name: 'lever knob', part: 'lever', kind: 'knob', at: new THREE.Vector3(.154, .102, 0), along: [0, 0, 1], palm: [-.7, -1, 0], from: [.7, 1, 0] }], fixed: { shell: 'one drawn sheet screwed to the foot' }, anchors: { lever: [.136, .100, 0], slots: [0, .188, 0], tray: [-.125, .003, 0] },
    walk: { legs: [{ name: 'round the toaster', keys: [[0, .24, .30, .62, 0, .10, 0, 34], [2.5, .44, .26, .34, .06, .10, 0, 34], [5, .46, .15, .12, .10, .07, 0, 32], [7, .10, .52, .30, 0, .14, 0, 34], [9, -.36, .30, .42, -.04, .09, 0, 34], [11, -.50, .17, .22, -.12, .04, 0, 34], [13, -.30, .28, .56, 0, .10, 0, 36]] }], at: { lever: 1.6, 'browning knob': 4.6, 'crumb tray': 10.4 } } });
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { 'browning knob': 0, 'crumb tray': 0 };
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [.38, .33, .80], look: [0, .095, 0], fov: 32, set: { lever: 0, toast: .1, open: rest } }, { pos: [.42, .62, .40], look: [.01, .13, 0], fov: 32, set: { lever: 1, toast: .3, open: rest } },
    { pos: [.62, .22, .34], look: [.05, .085, 0], fov: 32, set: { lever: 0, toast: .85, open: rest } }, { pos: [-.62, .32, .52], look: [-.06, .08, 0], fov: 34, set: { lever: 0, toast: .6, open: { ...rest, 'crumb tray': 1 } } }] });
}
