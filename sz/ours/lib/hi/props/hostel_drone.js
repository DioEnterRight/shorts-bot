// props/hostel_drone.js (Cons & Coins, on the Segment Zero engine): a QUADCOPTER a student built in his hostel, .69 m over its turning blades: orange hood, white belly, four aluminium arms, battery in a strap, a pocket torch as its lamp.
// Broken: one arm snapped, one foot and one rotor gone, it lies on its nose. Mended: a kitchen ladle is the arm and its bowl the foot, a table fan's blades are the rotor, an umbrella rib with black umbrella cloth is the other foot, blue tape,
// a bicycle bell on top. A paper tag hangs on a thread. Shapes: sz/ours/blender/hostel_drone.py. Facts: sz/ours/models/proof/hostel_drone/rounds.md. No name is drawn.
// Units: metres, y = 0 the ground it stands on, +Z = the front (lamp). Corner 1 front right (+X), 2 front left, 3 back left, 4 back right.
//   const D = await build(ctx, { parent, scale = 1, light = false })        light: a real spot light in the lamp
//   D.mended(0..1)      0 = as it fell, 1 = whole again. The repairs come one after the other: umbrella foot, ladle arm, blue tape, fan rotor, bicycle bell; it is lifted onto its feet first
//   D.repair({ 'ladle arm': 0..1, 'umbrella foot': .., 'fan rotor': .., 'blue tape': .., 'bicycle bell': .. })     one by one instead (null = follow mended again); D.stand(0..1) = nose on the ground .. on its feet (null = by itself)
//   D.rotors(angle, blur = 0)     angle in radians, a pure function of your time; blur 0..1: the blades dissolve into a turning disc (above about 5 turns a second a blade only flickers)
//   D.lamp(0..1)   D.bell(0..1) = the striker   D.tag = the paper, .16 x .09 m, its picture runs 0..1 over it: D.tag.material.map = yours.  D.set({ tag: false }) hides it with its thread
//   D.node['ladle arm'] … = every repair part, a group of its own; D.set({ open: { hood: 1, battery: 1 } })
import * as THREE from 'three';
import * as MESH from './hostel_drone_mesh.js';
import { kit, own, painted, used, thing, clamp, RAD } from '../lib/thing.js';

const C = Math.SQRT1_2, V = (x, y, z) => new THREE.Vector3(x, y, z), at = (r, y) => V(C * r, y, C * r), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, UP = V(0, 1, 0), XX = V(1, 0, 0);
const REPAIRS = ['umbrella foot', 'ladle arm', 'blue tape', 'fan rotor', 'bicycle bell'], FALL = 11.5, HEEL = V(0, 0, -.236), WAY = { 'rotor 1': -1, 'fan rotor': 1, 'rotor 3': -1, 'rotor 4': 1 };
const COMES = { 'umbrella foot': V(-.16, .02, .16), 'ladle arm': V(.18, .03, .18), 'fan rotor': V(0, .24, 0), 'bicycle bell': V(0, .22, 0) };

const board = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#1d5a3a'; c.fillRect(0, 0, w, h); c.lineWidth = 3;
  for (let i = 0; i < 90; i++) { let x = R() * w, y = R() * h; c.strokeStyle = R() < .8 ? '#2f7d53' : '#c9a24a'; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { const l = 20 + R() * 90, q = Math.floor(R() * 8) * Math.PI / 4; x += Math.cos(q) * l; y += Math.sin(q) * l; c.lineTo(x, y); } c.stroke(); c.fillStyle = '#d3ae58'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } }, { repeat: [16, 16], seed: 5 });
const weave = (a, b) => painted(256, 256, (c, w, h, R) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = (y / 4 % 2) * 4; x < w; x += 8) { c.fillStyle = b; c.globalAlpha = .35 + R() * .4; c.fillRect(x, y, 4, 4); } c.globalAlpha = 1; }, { repeat: [30, 30], seed: 9 });
const paper = () => painted(1024, 576, (c, w, h, R) => { c.fillStyle = '#e9dfc4'; c.fillRect(0, 0, w, h); used(c, w, h, R, { stains: 26, a: .10, scratches: 60 }); for (let i = 0; i < 900; i++) { c.strokeStyle = `rgba(${R() < .5 ? '150,128,88' : '255,252,240'},.16)`; c.lineWidth = 1; const x = R() * w, y = R() * h, q = R() * 6.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q) * 14, y + Math.sin(q) * 14); c.stroke(); } }, { seed: 14 });
const tapeSkin = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, l = 60 + R() * 220, q = R() * 6.3; c.strokeStyle = `rgba(${R() < .5 ? 30 : 230},${R() < .5 ? 30 : 230},130,.5)`; c.lineWidth = 2 + R() * 7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + R() * 60, y + R() * 60, x + Math.cos(q) * l, y + Math.sin(q) * l); c.stroke(); } }, { repeat: [14, 14], data: true, seed: 21 });
const whirl = () => painted(512, 512, (c, w) => { const m = w / 2, id = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const r = Math.hypot(x - m, y - m) / m, a = Math.atan2(y - m, x - m), k = r > 1 || r < .08 ? 0 : (.45 + .55 * Math.pow(Math.abs(Math.cos(a)), 3)) * (r > .92 ? (1 - r) / .08 : 1) * (.55 + .45 * r), i = (y * w + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = 255; id.data[i + 3] = 255 * k; } c.putImageData(id, 0, 0); });

export async function build(ctx, { parent = null, scale = 1, light = false } = {}) {
  const S = await kit(ctx), std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o), wire = c => phy({ color: c, roughness: .42, clearcoat: .3 });
  const prop = phy({ color: '#e5922c', roughness: .55, clearcoat: .15, clearcoatRoughness: .5 }), fan = phy({ color: '#2f8f8c', roughness: .60, clearcoat: .12, clearcoatRoughness: .5, transmission: 0 });
  const lens = phy({ color: '#fff8e8', roughness: .08, transparent: true, opacity: .16, clearcoat: 1, emissive: new THREE.Color('#ffd79a'), emissiveIntensity: 0, depthWrite: false }), bulb = std({ color: '#fff3d8', roughness: .3, emissive: new THREE.Color('#ffcf86'), emissiveIntensity: .15 }), mirror = std({ color: '#e8e6e0', metalness: 1, roughness: .16, emissive: new THREE.Color('#ffca80'), emissiveIntensity: 0 });
  const steel = (c, r, m = .72) => own(S.nickel, { color: c, roughness: r, metalness: m, roughnessMap: null, normalMap: null, envMapIntensity: 2.8, age: { uAgK: [.35, .15, .35, 2] } });
  const mats = { orange: S.paint('#e0591a', { wear: .5, gloss: .5 }), white: S.paint('#e9e3d3', { wear: .4, gloss: .45 }), alu: steel('#d4d7d8', .48, .60), steel: S.steel, brass: S.brass, copper: S.copper, slot: S.slot, rubber: S.rubber, ply: S.oak, board: std({ map: board(), roughness: .45, envMapIntensity: .8 }), chip: std({ color: '#17181a', roughness: .5 }),
    blue_can: wire('#2a3f7c'), white_box: wire('#d9d6cc'), shrink: wire('#d8b01f'), wire_red: wire('#b3201c'), wire_black: wire('#191919'), wire_yellow: wire('#d9ab22'), wire_white: wire('#d8d5cb'), pack: phy({ color: '#27456f', roughness: .30, clearcoat: .7, clearcoatRoughness: .25 }), band: wire('#e4c437'), plug: wire('#d8a61e'),
    strap: std({ map: weave('#141416', '#34343a'), roughness: .95 }), lampcase: own(S.enamel_black, { color: '#1b1b1d', roughness: .38 }), mirror, bulb, lens, motor_low: steel('#a6a9ac', .38), motor_top: own(S.enamel_black, { color: '#202329', roughness: .32, clearcoat: .6 }), prop, fan, ladle: steel('#f2f4f3', .33), bellmetal: steel('#ffffff', .24, .88), rib: steel('#a9adb0', .36),
    cloth: phy({ map: weave('#2c2c35', '#50505e'), roughness: .74, sheen: .9, sheenColor: new THREE.Color('#8a8aa6'), sheenRoughness: .5, side: THREE.DoubleSide }), thread: std({ color: '#c9b88e', roughness: .95 }), tape: phy({ color: '#2456a8', roughness: .40, clearcoat: .35, clearcoatRoughness: .4, bumpMap: tapeSkin(), bumpScale: .5 }), paper: std({ map: paper(), roughness: .92, side: THREE.DoubleSide }) };
  const leads = ['wire_red', 'wire_black', 'wire_yellow'].map((n, i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mats[n]); m.name = `motor wire ${i + 1}`; m.castShadow = m.receiveShadow = true; return m; }), discs = {}, tilt = new THREE.Quaternion(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), one = V(1, 1, 1);
  const lie = new THREE.Quaternion().setFromAxisAngle(V(-C, 0, C), 39 * RAD), FOOT = at(.3235, .0058);   // the snapped piece on the ground: it leans out on its foot, the torn end down
  let K = null;
  const far = (st, n) => { const i = REPAIRS.indexOf(n), w = st.repair?.[n]; return w ?? clamp(st.mended * (REPAIRS.length + 1) - 1 - i); };
  K = thing('hostel drone', { MESH, mats, parent, scale, state: { mended: 1, repair: null, stand: null, spin: 0, blur: 0, lamp: 0, bell: 0, tag: true }, plain: 'one small flying machine: no rooms',
    moves: [{ name: 'hood', key: 'hood', deg: 78, axis: [-1, 0, 0], motion: 'tipped back on its two hinges', linked: ['bicycle bell'] }, { name: 'battery', key: 'battery', m: .150, axis: [0, 0, -1], motion: 'drawn out of its strap to the back' },
      ...['rotor 1', 'fan rotor', 'rotor 3', 'rotor 4'].map(n => ({ name: n, deg: 330, axis: [0, WAY[n], 0], at: 'middle', motion: 'turns with its motor' })), { name: 'bell striker', key: 'striker', deg: 32, axis: [0, 1, 0], motion: 'flicked with the thumb, springs back' }],
    after: (st, node, home, k) => {
      const stand = ease(st.stand ?? st.mended * (REPAIRS.length + 1)), fall = FALL * RAD * (1 - stand), inner = node.ground;
      for (const n of REPAIRS) { const p = far(st, n), g = node[n]; g.visible = n === 'blue tape' ? p >= .5 : p > 0; if (COMES[n]) g.position.copy(home[n]).addScaledVector(COMES[n], 1 - ease(p)); }
      node['blue tape on the rib'].visible = node['blue tape'].visible && node['umbrella foot'].visible; node['blue tape on the hood'].visible = far(st, 'bicycle bell') >= 1;
      for (const n in WAY) node[n].quaternion.premultiply(q1.setFromAxisAngle(UP, WAY[n] * st.spin));
      if (st.bell) node['bell striker'].quaternion.premultiply(q1.setFromAxisAngle(UP, 32 * RAD * st.bell));
      if (!inner) return;
      tilt.setFromAxisAngle(XX, fall); inner.quaternion.copy(tilt); inner.position.copy(HEEL).sub(V(0, 0, 0).copy(HEEL).applyQuaternion(tilt)).multiplyScalar(scale); inner.updateMatrix(); I.compose(V(0, 0, 0).copy(HEEL).sub(HEEL.clone().applyQuaternion(tilt)), tilt, one).invert();
      const arm = far(st, 'ladle arm'), end = node['broken arm end'], m1 = node['motor 1']; end.visible = arm <= 0; M.compose(FOOT, lie, one); const E = I.clone().multiply(M); E.decompose(end.position, end.quaternion, one.clone());
      const on = at(.304, .1318).sub(at(.3235, 0)), a = V(0, 0, 0), qa = new THREE.Quaternion(); E.clone().multiply(new THREE.Matrix4().makeTranslation(on.x, on.y, on.z)).decompose(a, qa, one.clone());
      const s = ease((arm - .3) / .7); m1.position.copy(a).lerp(home['motor 1'], s).addScaledVector(UP, .09 * Math.sin(Math.PI * s)); m1.quaternion.copy(qa).slerp(q1.identity(), s);
      leads.forEach((w, i) => { const o = (i - 1) * .0036, across = V(C * o, 0, -C * o), p0 = at(.090, .1330).add(across), p1 = at(.112, .1366 + .0010 * i).add(across), z = at(-.0150, .0052).add(across).applyQuaternion(m1.quaternion).add(m1.position), mid = p1.clone().lerp(z, .5), low = (1 - s) * .035; mid.y += s * .0004 - low; const a1 = p1.clone().lerp(z, .22), a2 = p1.clone().lerp(z, .80); a1.y -= low * .6; a2.y -= low * .5;
        w.geometry.dispose(); w.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p1, a1, mid, a2, z], false, 'centripetal'), 40, .0011, 8); });
      const T = node['tag on its thread']; T.visible = !!st.tag; const h = V(0, 0, 0).copy(home['tag on its thread']).sub(HEEL).applyQuaternion(tilt).y, swing = h < .0965 ? Math.acos(clamp((h - .002) / .0965)) : 0; T.quaternion.setFromAxisAngle(XX, -fall - swing);
      bulb.emissiveIntensity = .15 + 9 * st.lamp; lens.emissiveIntensity = 1.6 * st.lamp; mirror.emissiveIntensity = 1.5 * st.lamp; if (K?.spot) K.spot.intensity = 14 * st.lamp;
      for (const n in discs) { discs[n].visible = st.blur > 0; discs[n].material.opacity = .34 * st.blur; } for (const m of [prop, fan]) { const t = st.blur > .001; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = 1 - .86 * st.blur; m.depthWrite = !t; } },
    fixed: { 'ladle handle': 'taped to the stump of the arm: it is the arm now', 'lamp glass': 'pressed into the torch head', 'lamp bulb': 'screwed into the torch', 'strap 1': 'glued to the belly', 'strap 2': 'glued to the belly' }, anchors: { lamp: [0, .124, .134], tag: [0, .058, .131], bell: [0, .215, .010], ladle: [.18, .134, .18], 'umbrella foot': [-.226, .02, .226], fan: [-.215, .166, .215], battery: [0, .078, -.09] },
    walk: { legs: [{ name: 'round the drone', keys: [[0, .55, .50, 1.05, 0, .10, 0, 36], [3, .10, .42, .80, 0, .12, .05, 38], [6, -.62, .40, .62, -.05, .12, .05, 38], [9, -.80, .42, -.45, 0, .11, -.05, 38], [12, .10, .60, -.76, 0, .10, -.08, 38], [15, .66, .66, -.30, .05, .11, 0, 38], [17, .60, .55, .70, 0, .12, 0, 38]] }], at: { 'bell striker': .9, hood: 2.6, 'fan rotor': 5.2, 'rotor 3': 8.2, battery: 10.6, 'rotor 4': 13.0, 'rotor 1': 15.4 } } });
  K.node.ground = K.inner; for (const w of leads) K.inner.add(w);
  const spin = whirl(); for (const n in WAY) { const d = new THREE.Mesh(new THREE.CircleGeometry(n === 'fan rotor' ? .101 : .131, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: n === 'fan rotor' ? '#7fd6d2' : '#ffc978', alphaMap: null, map: spin, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, roughness: .6 })); d.name = `whirl of ${n}`; d.visible = false; d.position.y = .004; K.node[n].add(d); discs[n] = d; }
  if (light) { const l = K.spot = new THREE.SpotLight('#ffdca6', 0, 9 * scale, 24 * RAD, .6, 1.4); l.position.set(0, .124, .140); l.target.position.set(0, -.10, 1.4); K.inner.add(l, l.target); }
  K.inner.traverse(o => { if (o.isMesh && o.name === 'tag') K.tag = o; });
  K.drawn = Object.fromEntries(Object.keys(WAY).map(n => [`whirl of ${n}`, 'the blur of a rotor at full speed, shown only while it flies']));
  Object.assign(K, { mended: v => K.set({ mended: v }), repair: o => K.set({ repair: o && { ...(K.state.repair || {}), ...o } }), stand: v => K.set({ stand: v }), rotors: (a, blur = 0) => K.set({ spin: a, blur: clamp(blur) }), lamp: v => K.set({ lamp: v }), bell: v => K.set({ bell: v }) });
  K.set({}); return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { hood: 0, battery: 0 };
  return stage(ctx, K, { kind: 'yard', views: [
    { pos: [.52, .46, 1.02], look: [0, .095, .02], fov: 36, set: { mended: 1, lamp: 0, open: shut } }, { pos: [-.66, .30, .72], look: [-.07, .10, .10], fov: 32, set: { mended: 1, lamp: 1, open: shut } },
    { pos: [.62, .22, .50], look: [.17, .085, .16], fov: 30, set: { mended: 1, lamp: 0, open: shut } }, { pos: [.30, .60, .40], look: [0, .13, -.02], fov: 32, set: { mended: 1, lamp: 0, open: { hood: 1, battery: .8 } } },
    { pos: [.60, .42, .98], look: [.04, .07, .06], fov: 36, set: { mended: 0, lamp: 0, open: shut } }, { pos: [.05, .30, .62], look: [0, .11, .06], fov: 34, set: { mended: 1, lamp: 1, open: shut } }] });
}
