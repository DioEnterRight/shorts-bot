// props/old_telephone.js (Cons & Coins, on the Segment Zero engine): a black bakelite DESK TELEPHONE with a rotary dial, as it stood in offices and shops from the 1940s to the late 1980s (India too), whole: the handset lifts off and its
// plungers rise, the finger wheel turns to the stop, the cover tips up on its rear edge: bells with their clapper, coils, terminal block, condenser. Shapes: sz/ours/blender/old_telephone.py. Facts: sz/ours/models/proof/old_telephone/rounds.md.
// No maker's name is drawn. Units: metres, y = 0 underneath, +Z = the dial's side. .25 x .16 x .18 without the line cord.
//   const K = await build(ctx, { parent, scale = 1, number = '24 1987' }) → { group, set, dial, ring, opens, dims, anchors, walk }
//   K.set({ lift: 0..1 (the handset), dial: 0..1, open: { 'telephone cover': 0..1 } })   K.dial(digit, k): the wheel for one digit, k 0..1 = out to the stop and back   K.ring(t): the clapper's shake at t seconds (null = still)
import * as THREE from 'three';
import * as MESH from './old_telephone_mesh.js';
import { kit, own, painted, used, thing, clamp } from './hand_kit.js';

const TILT = 43.3 * Math.PI / 180, N = [0, Math.sin(TILT), Math.cos(TILT)], DC = [0, .066, .050], TURN = 328, TIP = 32, INK = '#15130f';
const at = (z, r = 0) => new THREE.Vector3(DC[0], DC[1] + z * N[1], DC[2] + z * N[2]);
// the number ring: 1 on the right, over the top to the 0 below, as the wheel's holes show them
const numbers = () => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#e4ddc8'; c.fillRect(0, 0, w, h); used(c, w, h, R, { stains: 26, a: .12, scratches: 60 }); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 118px Georgia, serif';
  for (let i = 0; i < 10; i++) { const a = (45 + i * 28.33) * Math.PI / 180, r = .0268 / .0764 * w; c.fillText(String((i + 1) % 10), w / 2 + Math.cos(a) * r, h / 2 - Math.sin(a) * r); } }, { seed: 14 });
const card = no => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#e8dfc6'; c.fillRect(0, 0, w, h); used(c, w, h, R, { stains: 14, a: .14, scratches: 20 }); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 50px Georgia, serif'; c.fillText('TELEPHONE', w / 2, h * .33, w * .74); c.font = '700 96px Georgia, serif'; c.fillText(no, w / 2, h * .55, w * .80); c.fillStyle = '#8d1f17'; c.fillRect(w * .28, h * .70, w * .44, 7); }, { seed: 15 });

export async function build(ctx, { parent = null, scale = 1, number = '24 1987' } = {}) {
  const S = await kit(ctx), wire = c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), cloth = painted(256, 256, (c, w, h) => { c.fillStyle = '#2c2019'; c.fillRect(0, 0, w, h); for (const [q, col] of [[1, '#5a4534'], [-1, '#16100c']]) for (let y = -w; y < h + w; y += 32) { c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + q * w); c.stroke(); } }, { repeat: [110, 110] });
  const cord = new THREE.MeshStandardMaterial({ map: cloth, roughness: .92 }), chrome = own(S.nickel, { color: '#dad9d4', roughness: .24, roughnessMap: null, normalMap: null, envMapIntensity: 1.4, age: { uAgK: [.5, .15, .3, 3] } });
  const mats = { bakelite: own(S.enamel_black, { color: '#14100e', roughness: .26, clearcoat: .8, clearcoatRoughness: .14, age: { uAgK: [.55, .12, .45, 2] } }), chrome, enamel: own(S.enamel_white, { color: '#ded6c0' }), slot: S.slot, steel: S.steel, rubber: S.rubber, brass: S.brass, copper: S.copper, tin: S.galvanized, cord,
    wire_red: wire('#9b2a20'), wire_green: wire('#2f6a43'), wire_white: wire('#cfc8b6'), wire_blue: wire('#2c4a86') };
  // the handset's cord follows the handset
  const line = new THREE.Mesh(new THREE.BufferGeometry(), cord); line.name = 'handset cord'; line.castShadow = line.receiveShadow = true;
  const K = thing('old telephone', { MESH, mats, parent, scale, plain: 'one small machine: no rooms',
    moves: [{ name: 'handset', key: 'lift', m: .08, axis: [0, 1, 0], motion: 'lifted off the cradle', linked: ['cradle plunger 1', 'cradle plunger 2'], seal: ['handset cord'] }, { name: 'telephone dial', key: 'dial', deg: TURN, axis: [0, -N[1], -N[2]], at: 'middle', motion: 'dialled round to the stop, runs back by itself' }, { name: 'telephone cover', key: 'cover', deg: TIP, axis: [-1, 0, 0], motion: 'tipped up on its rear edge', seal: ['handset cord'] }],
    after: (st, node, home, k) => { const lift = k('handset'), w = TIP * Math.PI / 180 * k('telephone cover') * (1 - lift);   // on its cradle the handset tips with the cover; lifted, it stays in the hand
      { const y = home.handset.y - .006 + .08 * lift, z = home.handset.z + .089; node.handset.position.set(0, .006 + y * Math.cos(w) + z * Math.sin(w), -.089 + z * Math.cos(w) - y * Math.sin(w)); node.handset.rotation.set(-w, 0, 0); } const up = clamp(lift / .12); for (const i of [1, 2]) node[`cradle plunger ${i}`].position.y = home[`cradle plunger ${i}`].y - .0035 + .0085 * up;
      const y0 = .1062 + .08 * lift, a = new THREE.Vector3(.1262, .006 + y0 * Math.cos(w) + .062 * Math.sin(w), -.089 + .062 * Math.cos(w) - y0 * Math.sin(w)), h = a.y - .1122, b = a.z + .027, z = new THREE.Vector3(.052, .0030, -.0800), far = .150 + h * .12;
      line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, new THREE.Vector3(.1400, .098 + h * .85, -.034 + b * .9), new THREE.Vector3(far, .060 + h * .5, -.058 + b * .6), new THREE.Vector3(far - .006, .012 + h * .10, -.088), new THREE.Vector3(.112, .0042 + h * .02, -.112), new THREE.Vector3(.060, .0030, -.1000), z], false, 'centripetal'), 72, .0026, 9); },
    fixed: { 'finger stop': 'screwed to the plate' }, drawn: { 'printed ring': 'numbers printed on enamel', 'number card': 'a card under its frame' }, grips: [{ name: 'handset handle', part: 'handset', kind: 'bar', at: new THREE.Vector3(0, .1375, -.027) }], anchors: { handset: [0, .136, -.027], dial: [0, .073, .057], ear: [-.096, .101, -.027] },
    walk: { legs: [{ name: 'round the telephone', keys: [[0, .18, .26, .46, 0, .07, 0, 34], [2.5, .06, .22, .30, 0, .070, .03, 32], [5, -.22, .27, .34, 0, .10, 0, 36], [7.5, -.10, .10, .42, 0, .065, 0, 32], [10, .16, .080, .38, 0, .055, -.01, 32], [12, .32, .13, .30, 0, .055, -.02, 34]] }], at: { 'telephone dial': 1.8, handset: 4.4, 'telephone cover': 8.2 } } });
  K.inner.add(line);
  const print = (map, r, z, on, name) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshPhysicalMaterial({ map, roughness: .42, clearcoat: .4 })); m.name = name; m.receiveShadow = true; m.rotation.x = -TILT; const w = at(z), o = new THREE.Vector3(); for (let q = on; q !== K.inner; q = q.parent) o.add(q.position); m.position.copy(w.sub(o)); on.add(m); return m; };
  print(numbers(), .0381, .00688, K.node['telephone cover'], 'printed ring'); print(card(number), .0147, .01158, K.node['telephone cover'], 'number card');
  K.dial = (d, k = 0) => { const n = (Number(d) + 9) % 10, top = (73 + n * 28.33) / TURN; return K.set({ dial: top * (k < .55 ? k / .55 : (1 - k) / .45) }); };
  K.walk.for = 1.5; K.set({}); return K;   // worked slowly: nothing on a desk telephone jumps
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [.32, .33, .68], look: [.01, .068, 0], fov: 32, set: { lift: 0, dial: 0, open: { 'telephone cover': 0 } } }, { pos: [.05, .23, .27], look: [0, .070, .035], fov: 32, set: { lift: 0, dial: .4, open: { 'telephone cover': 0 } } },
    { pos: [-.40, .36, .70], look: [.01, .12, 0], fov: 34, set: { lift: .9, dial: 0, open: { 'telephone cover': 0 } } }, { pos: [.18, .085, .44], look: [0, .065, -.02], fov: 34, set: { lift: 0, dial: 0, open: { 'telephone cover': 1 } } }] });
}
