// props/ship_cannon.js (Cons & Coins, on the Segment Zero engine): an English iron 6-POUNDER of about 1690 (the gun of HMS Dartmouth) on a wooden sea carriage with four trucks, cap squares, quoin and breeching rope. It elevates
// (the quoin is drawn back), its trucks roll, it can run back and throw smoke. Shapes: sz/ours/blender/ship_cannon.py. Facts: sz/ours/models/proof/ship_cannon/rounds.md. Takes the place of pirate/cannon.
// Units: metres, y = 0 the deck, +Z = the muzzle. .72 x .78 x 2.29.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, grips, anchors, walk }
//   K.set({ elevate: 0..1 (0..7 degrees), recoil: 0..1 (run back .6 m, the trucks rolling), fire: 0..1 (0 = no smoke; 0 < fire = the age of the puff) })
import * as THREE from 'three';
import * as MESH from './ship_cannon_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

const YT = .56, YB = .615, RUN = .6, TRUCKS = [['fore truck L', .180], ['fore truck R', .180], ['hind truck L', .155], ['hind truck R', .155]];
// cast iron: near black, a brown bloom of rust, grease; its edges run on
const bloom = () => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#454243'; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -200 && X < w + 200 && Y > -200 && Y < h + 200) f(X, Y, a, b, q); } } };
  each(110, (x, y, a, b, q) => { const r = 30 + a * 150, col = q < .55 ? '96,54,32' : q < .8 ? '16,15,16' : '86,84,82', g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${.12 + b * .3})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); });
  each(2600, (x, y, a, b, q) => { c.fillStyle = q < .5 ? `rgba(12,10,10,${.2 + b * .4})` : q < .85 ? `rgba(128,76,44,${.15 + b * .35})` : `rgba(150,150,148,${.1 + b * .2})`; c.beginPath(); c.ellipse(x, y, .8 + a * a * 4, .8 + a * a * 3, b * 3, 0, 7); c.fill(); }); }, { repeat: [1.6, 1.6], seed: 61 });
const hemp = () => painted(256, 256, (c, w, h, R) => { c.fillStyle = '#8a7350'; c.fillRect(0, 0, w, h); for (let k = -8; k < 16; k++) { c.strokeStyle = 'rgba(58,44,26,.75)'; c.lineWidth = 7; c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 256, 256); c.stroke(); c.strokeStyle = 'rgba(196,172,128,.5)'; c.lineWidth = 5; c.beginPath(); c.moveTo(k * 32 + 14, 0); c.lineTo(k * 32 + 270, 256); c.stroke(); }
  for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(${R() < .5 ? '40,30,18' : '214,192,150'},${.2 + R() * .4})`; c.fillRect(R() * w, R() * h, 2, 2 + R() * 6); } }, { repeat: [30, 1], seed: 5 });
const puff = () => painted(256, 256, (c, w, h, R) => { for (let i = 0; i < 70; i++) { const a = R() * 6.3, d = R() * R() * 80, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 18 + R() * 34, v = 190 + R() * 55 | 0, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${v},${v},${v - 6},.20)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }, { seed: 71 });

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx);
  const iron = own(S.cast_iron, { color: '#ffffff', roughness: .56, roughnessMap: null, metalness: .55, envMapIntensity: 1.0, age: { uAgK: [.6, .55, .7, 1] } }, bloom());
  const mats = { gun_iron: iron, iron: own(S.rusty_iron, { color: '#4a3b32', roughness: .6 }), oak: own(S.oak_dark, { color: '#7c6a5a', roughness: .72, envMapIntensity: .7, age: { uAgK: [.95, .7, .8, 1], uAgT: [.2, .2, 0, .5] } }), truck: own(S.oak_dark, { color: '#6b5a4c', roughness: .75, envMapIntensity: .7, age: { uAgK: [1, .8, .8, 1], uAgT: [.22, .2, 0, .5] } }), slot: S.slot };
  const rope = new THREE.MeshStandardMaterial({ map: hemp(), bumpMap: hemp(), bumpScale: 2, roughness: .95, envMapIntensity: .5 });
  let lines = null, smoke = null, box = null;
  const rope_ = (pts, r = .021) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), pts.length * 10, r, 10), rope); m.castShadow = m.receiveShadow = true; return m; };
  // the breeching: seized to its ring bolts, round the neck of the cascabel; the ends lie on the deck
  const breeching = k => { if (!lines) { lines = new THREE.Group(); lines.name = 'breeching rope'; box.add(lines); } for (const m of [...lines.children]) { m.geometry.dispose(); lines.remove(m); }
    const a = 7 * Math.PI / 180 * k, s = 2.21 - 1.205, ny = YT + (YB - YT) * Math.cos(a) - s * Math.sin(a), nz = -(s * Math.cos(a) + (YB - YT) * Math.sin(a)), rx = .149 + .0447 * .40 + .090 - .045, q = .072;
    const neck = []; for (let i = 0; i <= 8; i++) { const t = Math.PI - i / 8 * Math.PI; neck.push([q * Math.cos(t), ny + q * Math.sin(t), nz]); }
    const side = s_ => [[s_ * (rx + .022), .330, -.405], [s_ * (rx + .024), .370, -.44], [s_ * .262, ny - .150, -.66], [s_ * .205, ny - .050, -.90], [s_ * .100, ny - .004, nz - .012]];
    lines.add(rope_([...side(-1), ...neck, ...side(1).reverse()]));
    for (const s_ of [-1, 1]) { const coil = [[s_ * (rx + .022), .330, -.405], [s_ * (rx + .030), .20, -.33], [s_ * (rx + .024), .06, -.30]]; for (let i = 0; i <= 26; i++) { const t = i / 26 * Math.PI * 4; coil.push([s_ * (.290 + .048 * Math.cos(t) - i * .0004), .022 + i * .0010, -.30 - .055 - .055 * Math.sin(t)]); } lines.add(rope_(coil)); } };
  const smokeAt = v => { if (smoke) { box.remove(smoke); smoke = null; } if (!(v > 0)) return; smoke = new THREE.Group(); smoke.name = 'smoke'; const tex = puff(), rnd = (i, s) => (Math.sin(i * 91.7 + s * 13.1) * 43758.5) % 1;
    for (let i = 0; i < 30; i++) { const t = i / 29, p = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: Math.max(0, 1 - v * .8) * (1 - t * .25), rotation: i * 1.7, color: i < 3 && v < .12 ? '#ffd9a0' : '#d8d5cd' }));
      const far = (.12 + t * 1.5) * (.35 + v); p.position.set(rnd(i, 1) * .22 * t * (1 + v), YB + rnd(i, 2) * .2 * t + v * .25 * t, 1.23 + far); p.scale.setScalar((.18 + .75 * t) * (.45 + v)); smoke.add(p); } box.add(smoke); };
  const K = thing('ship cannon', { MESH, mats, parent, scale, state: { recoil: 0, fire: 0 }, plain: 'a gun on its carriage: no rooms',
    moves: [{ name: 'gun', key: 'elevate', deg: 7, axis: [-1, 0, 0], at: 'middle', min: 6, motion: 'turns on its trunnions as the quoin is drawn back', source: 'McBride 1976 the trunnions; Falconer the bed; the angle A', linked: ['quoin'] },
      ...TRUCKS.map(([n]) => ({ name: n, deg: 360, axis: [1, 0, 0], at: 'middle', motion: 'rolls on its axletree arm', source: 'Falconer' }))],
    after: (st, node, home, k) => { if (!box) return; node.quoin.position.z = home.quoin.z - .16 * k('gun'); box.position.z = -RUN * (st.recoil || 0);
      for (const [n, r] of TRUCKS) node[n].rotation.x = 2 * Math.PI * k(n) - RUN * (st.recoil || 0) / r;
      breeching(k('gun')); smokeAt(st.fire); },
    fixed: { 'cap square': 'keyed shut over the trunnion', 'linch pin': 'holds the truck on' }, grips: [{ name: 'quoin handle', part: 'quoin', kind: 'pull', at: new THREE.Vector3(0, .395, -1.06) }, { name: 'breeching', part: 'breeching rope', kind: 'bar', at: new THREE.Vector3(.20, .56, -.90) }],
    anchors: { muzzle: [0, YB, 1.21], vent: [0, .77, -.75], quoin: [0, .39, -.95] },
    walk: { legs: [{ name: 'round the gun', keys: [[0, 2.2, 1.35, 2.3, 0, .45, 0, 36], [3, 1.9, .85, .55, 0, .36, -.05, 36], [5.5, 1.85, .80, -.95, 0, .38, -.45, 36], [8, 1.9, 1.05, -.75, 0, .50, -.30, 36], [10.5, .9, 1.45, -2.4, 0, .45, -.45, 36], [13, -1.85, .80, -1.25, 0, .36, -.45, 36], [15.5, -1.9, .85, .35, 0, .36, -.05, 36], [18, -1.6, 1.3, 2.2, 0, .5, .2, 38]] }],
      at: { 'fore truck R': 2.6, 'hind truck R': 4.6, gun: 7.6, 'hind truck L': 12.4, 'fore truck L': 14.8 } } });
  box = K.inner; K.set({});
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { gun: 0 };
  return stage(ctx, K, { kind: 'yard', views: [
    { pos: [-3.2, 2.0, 3.4], look: [0, .42, .06], fov: 44, set: { open: rest, recoil: 0, fire: 0 } }, { pos: [-3.5, 1.9, -2.9], look: [0, .42, -.05], fov: 44, set: { open: rest, recoil: 0, fire: 0 } },
    { pos: [-3.3, 1.25, -1.25], look: [0, .44, -.68], fov: 40, set: { open: { gun: 1 }, recoil: 0, fire: 0 } }, { pos: [-5.7, 2.1, 2.7], look: [0, .46, .25], fov: 46, set: { open: rest, recoil: .5, fire: .12 } }] });
}
