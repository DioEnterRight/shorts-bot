// props/bank.js (Cons & Coins, on the Segment Zero engine): a small one-storey American town BANK of 1901, whole: three brick front bays in a painted arcade, date panel, corbelled cornice, tin canopy
// on posts, double doors; a banking room with a marble counter and a brass teller cage, a vault with an iron door, a barred day gate, deposit boxes and a safe, and a back office with a fireplace.
// Shapes: sz/ours/blender/bank.py. Facts: sz/ours/models/proof/bank/rounds.md (HABS GA-2218). Takes the place of the old bank sets.
// Units: metres, y = 0 the pavement, front to +Z, the front face at z = 0. About 7.1 x 6.95 x 16.4.
//   const K = await build(ctx, { parent, scale = 1, lamps = true }) → { group, set, opens, sections, grips, anchors, walk, dims }
//   K.set({ open: { 'front door L': 1, 'vault door': 1, 'cash drawer': .5, … } })
import * as THREE from 'three';
import * as MESH from './bank_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

const Std = o => new THREE.MeshStandardMaterial(o);
// the meshes carry box pictures in metres: a picture that covers du x dv metres repeats 1/du, 1/dv times
const rep = (du, dv) => [1 / du, 1 / dv];

// brick: eight bricks and sixteen courses in 1.8 x 1.2 m; american = every eighth course is headers
const bricks = (tone, american, data, seed) => painted(1024, 1024, (c, w, h, R) => {
  c.fillStyle = data ? '#383838' : '#a99b88'; c.fillRect(0, 0, w, h);
  const ch = h / 16, bw = w / 8, m = 6;
  for (let j = 0; j < 16; j++) { const head = american && j % 8 === 0, n = head ? 16 : 8, l = head ? bw / 2 : bw, off = head ? bw / 4 : (j % 2) * bw / 2;
    for (let i = -1; i <= n; i++) { const x = i * l + off + m / 2, y = j * ch + m / 2, q = R(), v = .82 + R() * .34;
      c.fillStyle = data ? `rgb(${190 + q * 40},${190 + q * 40},${190 + q * 40})` : `rgb(${tone[0] * v + (q < .12 ? -26 : 0)},${tone[1] * v},${tone[2] * v})`; c.beginPath(); c.roundRect(x, y, l - m, ch - m, 3); c.fill();
      for (let k = 0; k < 22; k++) { c.fillStyle = data ? `rgba(${R() < .5 ? '40,40,40' : '255,255,255'},${.15 + R() * .3})` : `rgba(${R() < .65 ? '52,24,18' : '224,180,150'},${.12 + R() * .26})`; c.fillRect(x + R() * (l - m - 8), y + R() * (ch - m - 6), 1 + R() * 7, 1 + R() * 4); } } }
  if (!data) used(c, w, h, R, { stains: 26, stain: '50,34,28', a: .2, scratches: 40 });
}, { data, repeat: rep(1.8, 1.2), seed });

const tin = data => painted(512, 512, (c, w, h) => {   // pressed tin: 2 x 2 squares in 1.22 m, each a moulded frame round a rosette
  c.fillStyle = data ? '#777777' : '#d6d1c2'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * w / 2, y = j * h / 2, s = w / 2;
    for (const [k, a] of [[6, '#ffffff'], [16, '#222222'], [28, '#d0d0d0'], [44, '#4a4a4a']]) { c.strokeStyle = data ? a : `rgba(${a === '#ffffff' || a === '#d0d0d0' ? '255,253,244' : '112,104,88'},.55)`; c.lineWidth = 7; c.strokeRect(x + k, y + k, s - 2 * k, s - 2 * k); }
    for (let p = 0; p < 8; p++) { const t = p * Math.PI / 4; c.fillStyle = data ? '#c8c8c8' : 'rgba(150,140,118,.5)'; c.beginPath(); c.ellipse(x + s / 2 + Math.cos(t) * 46, y + s / 2 + Math.sin(t) * 46, 36, 15, t, 0, 7); c.fill(); }
    c.fillStyle = data ? '#ffffff' : '#e8e3d4'; c.beginPath(); c.arc(x + s / 2, y + s / 2, 20, 0, 7); c.fill(); } }, { data, repeat: rep(1.22, 1.22), seed: 3 });

const veined = (base, vein, seed, du) => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { let x = R() * w, y = R() * h, a = R() * 6.3; c.strokeStyle = `rgba(${vein},${.07 + R() * R() * .35})`; c.lineWidth = .6 + R() * R() * 5; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 22; k++) { a += (R() - .5) * .9; x += Math.cos(a) * 22; y += Math.sin(a) * 22; c.lineTo(x, y); } c.stroke(); }
  used(c, w, h, R, { stains: 70, stain: vein, a: .09, scratches: 30 }); }, { repeat: rep(du, du), seed });

const chequer = () => painted(1024, 1024, (c, w, h, R) => { const s = w / 8;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const pale = (i + j) % 2; c.fillStyle = pale ? '#cfc9bb' : '#5d5a55'; c.fillRect(i * s, j * s, s, s);
    for (let k = 0; k < 5; k++) { let x = i * s + R() * s, y = j * s + R() * s; c.strokeStyle = pale ? 'rgba(110,104,96,.35)' : 'rgba(200,195,185,.28)'; c.lineWidth = 1 + R() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(i * s + R() * s, j * s + R() * s); c.stroke(); }
    c.strokeStyle = 'rgba(50,44,36,.7)'; c.lineWidth = 3; c.strokeRect(i * s, j * s, s, s); }
  used(c, w, h, R, { stains: 50, stain: '90,70,50', a: .14, scratches: 160 }); }, { repeat: rep(2, 2), seed: 11 });

const boards = () => painted(1024, 1024, (c, w, h, R) => { const n = 11, s = w / n;
  for (let i = 0; i < n; i++) { const v = .84 + R() * .3; c.fillStyle = `rgb(${124 * v},${86 * v},${52 * v})`; c.fillRect(i * s, 0, s, h);
    for (let k = 0; k < 46; k++) { const x = i * s + 4 + R() * (s - 8); c.strokeStyle = `rgba(${R() < .6 ? '62,38,20' : '188,146,100'},${.14 + R() * .3})`; c.lineWidth = 1 + R() * 2; const y = R() * h, l = 80 + R() * 460; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 8, y + l); c.stroke(); }
    c.fillStyle = 'rgba(24,14,6,.85)'; c.fillRect(i * s, 0, 3, h); const y = R() * h; c.fillRect(i * s, y, s, 3); }
  used(c, w, h, R, { stains: 44, stain: '40,26,14', a: .2, scratches: 200 }); }, { repeat: rep(1.6, 1.6), seed: 14 });

const carpet = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#6d2a24'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + .5) * w / 4, y = (j + .5) * h / 4; c.fillStyle = '#c1a071'; c.beginPath(); c.moveTo(x, y - 46); c.lineTo(x + 34, y); c.lineTo(x, y + 46); c.lineTo(x - 34, y); c.fill(); c.fillStyle = '#27384a'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); c.fillStyle = '#c1a071'; c.fillRect(x + 54, y + 54, 16, 16); }
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${R() < .5 ? '20,8,6' : '222,190,150'},${.1 + R() * .28})`; c.fillRect(R() * w, R() * h, 2, 3); } }, { repeat: rep(.9, .9), seed: 21 });

export async function build(ctx, { parent = null, scale = 1, lamps = true } = {}) {
  const S = await kit(ctx);
  const brick = (tone, american, seed, color = '#ffffff') => Std({ map: bricks(tone, american, false, seed), bumpMap: bricks(tone, american, true, seed), bumpScale: 2.2, roughness: .9, envMapIntensity: .6, color });
  const plain = (color, roughness, o = {}) => Std({ color, roughness, ...o });
  const mats = {
    brick: brick([150, 74, 54], false, 31), brickside: brick([138, 68, 50], true, 37), brickdark: brick([112, 54, 42], false, 41),
    plaster: own(S.plaster, {}), paint: S.paint('#ded8c8', { gloss: .2, wear: .5 }), paintdark: S.paint('#56463a', { gloss: .25 }), sign: S.paint('#18291f', { gloss: .5 }), trim: S.paint('#e4ddcb', { gloss: .4 }), post: S.paint('#d3ccba', { gloss: .25, wear: .6 }),
    gold: own(S.brass, { color: '#c9a255', roughness: .5 }), brass: own(S.brass, { roughness: .55 }), silver: S.nickel, iron: S.cast_iron, slot: S.slot, steel: own(S.cast_iron, { color: '#a9b4b2', roughness: .62, metalness: .25 }), safeblack: plain('#33463f', .5, { metalness: .15 }), signgold: plain('#f0cf7c', .5),
    stone: own(S.concrete, { color: '#cfc7b4' }), concrete: S.concrete, tin: own(S.galvanized, { color: '#8d8a84' }), glass: S.glass, tar: S.tar, terracotta: S.clay,
    door: own(S.oak, { roughness: .42 }), oak: own(S.oak, { roughness: .5 }), walnut: S.oak_dark, bark: S.oak_dark,
    tile: Std({ map: chequer(), roughness: .34, envMapIntensity: .8 }), boards: Std({ map: boards(), roughness: .6 }), rug: Std({ map: carpet(), roughness: .98, envMapIntensity: .3 }),
    ceiling: Std({ map: tin(false), bumpMap: tin(true), bumpScale: 4, roughness: .48, metalness: .25 }), ceilingtrim: plain('#d6d1c2', .5, { metalness: .2 }),
    marble: Std({ map: veined('#e6e2d8', '96,94,96', 51, 1.3), roughness: .24, envMapIntensity: .8 }), marbledark: Std({ map: veined('#6c6a68', '226,222,214', 57, 1), roughness: .22 }),
    leather: S.leather, paper: plain('#e9e0c6', .9), canvas: plain('#a8987a', .98), soot: plain('#0e0b09', 1),
    frosted: new THREE.MeshPhysicalMaterial({ color: '#dfe8e6', roughness: .62, transparent: true, opacity: .62 }),
    shade: plain('#1d5a3a', .2, { emissive: new THREE.Color('#0d3a22'), emissiveIntensity: .5 }), globe: plain('#f6ecd2', .25, { emissive: new THREE.Color('#ffdc9a'), emissiveIntensity: .9 }),
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), FL = .12;
  const quad = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  const lobby = ['marble floor', 'ceiling', 'wall E plaster', 'front plaster', 'counter lobby side', 'cage lobby side', 'check desk', 'bench', 'partition', 'lobby things', 'wall W plaster'];
  const vault = ['deposit boxes', 'safe', 'money bags', 'vault shelves', 'vault walls', 'marble floor', 'vault inner door'];
  const office = ['board floor', 'rug', 'banker desk', 'banker chair', 'visitor chair', 'banker things', 'filing cabinet', 'fireplace', 'mantel things', 'partition', 'rear plaster', 'wall W plaster', 'wall E plaster', 'lamp'];
  const hinge = 'swung on its hinges';

  const K = thing('bank', { MESH, mats, parent, scale, plain: undefined,
    moves: [
      { name: 'front door L', key: 'doorL', deg: 95, axis: [0, 1, 0], kind: 'hinge', min: 90, motion: 'the two leaves swung together into the banking room', source: 'A', outline: quad(-2.775, -1.565, FL, 2.2, -.135), eye: [-2.2, 1.6, 2.6], inside: lobby },
      { name: 'counter gate', key: 'gate', deg: 95, axis: [0, 1, 0], kind: 'turn', at: 'end', motion: 'a low barred gate in the counter, swung into the tellers\u2019 room', source: 'A' },
      { name: 'cash drawer', key: 'drawer', m: .22, axis: [1, 0, 0], kind: 'push', motion: 'drawn out of the teller\u2019s shelf', source: 'A' },
      { name: 'vault door', key: 'vault', deg: 100, axis: [0, 1, 0], kind: 'hinge', min: 90, motion: 'the heavy iron door swung out on its two hinges', source: 'HABS GA-2218: a heavy metal door with an inner thin one', outline: quad(1.45, 2.45, FL + .03, 2.14, -6.14), eye: [1.6, 1.65, -4.9], inside: vault },
      { name: 'vault inner door', key: 'inner', deg: 92, axis: [0, -1, 0], kind: 'turn', at: 'end', motion: 'the thin barred door behind it, swung into the vault', source: 'HABS GA-2218; the bars A' },
      { name: 'safe door', key: 'safe', deg: 100, axis: [0, 1, 0], kind: 'hinge', min: 90, motion: hinge, source: 'A', outline: quad(1.37, 1.93, FL + .11, FL + .79, -7.56), eye: [1.6, 1.3, -6.75], inside: ['safe', 'safe papers', 'safe coins'] },
      { name: 'office door', key: 'office', deg: 100, axis: [0, 1, 0], kind: 'hinge', min: 90, motion: hinge + ', into the back office', source: 'A', outline: quad(-2.05, -1.05, FL, FL + 2.12, -8.805), eye: [-1.4, 1.65, -7.2], inside: office.filter(n => n !== 'partition') },
      { name: 'rear door', key: 'rear', deg: 100, axis: [0, -1, 0], kind: 'hinge', min: 90, motion: hinge + ', into the back office', source: 'HABS GA-2218: a four-light panelled door', outline: [[-1.66, FL, -13.595], [-2.54, FL, -13.595], [-2.54, 2.24, -13.595], [-1.66, 2.24, -13.595]], eye: [-2.0, 1.6, -15.6], inside: office },
    ],
    grips: [
      { name: 'front door handle L', part: 'front door L', kind: 'pull', at: V(-2.255, 1.21, -.059) }, { name: 'front door handle R', part: 'front door R', kind: 'pull', at: V(-2.085, 1.21, -.059) },
      { name: 'counter gate rail', part: 'counter gate', kind: 'bar', at: V(2.58, FL + 1.135, -4.6) }, { name: 'cash drawer knob', part: 'cash drawer', kind: 'knob', at: V(.084, FL + .68, -2.48) },
      { name: 'vault wheel', part: 'vault door', kind: 'knob', at: V(2.008, FL + 1.158, -6.038) }, { name: 'safe handle', part: 'safe door', kind: 'pull', at: V(1.58, FL + .37, -7.502) },
      { name: 'office door knob', part: 'office door', kind: 'knob', at: V(-1.12, FL + .93, -8.73) }, { name: 'rear door handle', part: 'rear door', kind: 'pull', at: V(-1.75, 1.21, -13.519) },
    ],
    anchors: { front: [0, 3.4, .1], date: [0, 5.86, .1], counter: [-.5, 1.3, -3.1], cage: [-.35, 2.0, -3.1], vault: [1.95, 1.3, -6.1], safe: [1.65, .6, -7.6], office: [.3, 1.0, -11.3] },
    // the right leaf goes with the left one, the other way round
    after: (st, node, home, k) => { node['front door R'].quaternion.setFromAxisAngle(V(0, -1, 0), 95 * THREE.MathUtils.DEG2RAD * k('front door L')); },
    fixed: { 'front door R': 'the other leaf of the front door: it swings with the left one', 'front window 1': 'one fixed sash', 'front window 2': 'one fixed sash', 'wall E window 1': 'sashes shut', 'wall E window 2': 'sashes shut', 'wall E window 3': 'sashes shut', 'wall E window 4': 'sashes shut', 'rear window': 'sashes shut',
      'front panels': 'brickwork', 'front door frame': 'the frame', 'rear door frame': 'the frame', 'counter gate post': 'a marble post', 'drawer -3.7': 'the second teller\u2019s drawer, locked' },
    sections: [
      { name: 'banking room', box: [V(-3.175, FL, -8.75), V(3.175, 4.39, -.33)], eyes: [V(-1.9, 1.8, -1.0), V(-.9, 1.8, -5.5)], parts: [...lobby, 'lamp', 'vault walls', 'vault door', 'teller shelf', 'stool', 'cashier desk'] },
      { name: 'vault', box: [V(1.09, FL, -8.41), V(3.16, 2.67, -6.54)], eyes: [V(1.75, 1.65, -6.8), V(1.5, 1.4, -7.3)], parts: [...vault, 'vault lamp'] },
      { name: 'back office', box: [V(-3.175, FL, -13.39), V(3.175, 4.39, -8.86)], eyes: [V(-.9, 1.8, -9.5), V(.8, 1.7, -12.6)], parts: [...office, 'office door', 'rear door'] },
    ],
    walk: { legs: [
      { name: 'street and banking room', keys: [[0, -1.2, 1.7, 8.0, -.4, 2.9, 0, 46], [2, -2.0, 1.65, 4.6, -2.15, 1.5, -.2, 46], [4, -2.17, 1.6, 1.8, -2.17, 1.3, -.5, 52], [6, -2.17, 1.62, -.9, -1.2, 1.35, -2.4, 60], [8, -2.0, 1.7, -2.2, .2, 1.3, -3.0, 62], [10, -1.9, 1.7, -3.9, .3, 1.2, -3.8, 60], [11.6, -1.2, 1.7, -5.4, 1.6, 1.1, -5.0, 60], [13, .4, 1.75, -5.6, 2.6, .9, -4.5, 58]] },
      { name: 'behind the counter', keys: [[13, .4, 1.75, -5.6, 2.6, .9, -4.5, 58], [15, 2.5, 1.8, -5.1, 2.4, 1.0, -3.4, 60], [16.6, 2.2, 1.8, -3.9, .2, .8, -2.7, 58], [18.4, 1.4, 1.75, -3.0, .0, .75, -2.45, 54], [19.6, 2.3, 1.8, -3.9, 1.0, .9, -4.6, 56], [21, 2.5, 1.8, -5.1, 1.6, 1.2, -6.1, 58]] },
      { name: 'the vault', keys: [[21, 2.5, 1.8, -5.1, 1.6, 1.2, -6.1, 58], [22.4, .8, 1.7, -5.2, 2.1, 1.1, -6.1, 56], [25, 1.75, 1.65, -5.5, 1.9, 1.1, -6.8, 56], [27, 1.9, 1.65, -6.5, 2.0, .9, -7.6, 62], [29, 1.9, 1.65, -6.8, 1.6, .5, -7.8, 60], [31, 1.85, 1.65, -6.5, 3.0, 1.0, -7.6, 62]] },
      { name: 'back office', keys: [[31, 1.85, 1.65, -6.5, 3.0, 1.0, -7.6, 62], [32.4, 1.8, 1.65, -5.5, .4, 1.3, -5.8, 60], [34, -.8, 1.65, -6.4, -1.6, 1.2, -8.8, 56], [36, -1.55, 1.65, -7.6, -1.55, 1.2, -9.0, 58], [38, -1.55, 1.65, -9.3, .2, .9, -11.3, 62], [40, -1.2, 1.65, -10.4, 2.8, .8, -11.3, 64], [42, -1.3, 1.65, -10.9, -2.2, 1.1, -13.5, 62], [44, -1.4, 1.65, -11.2, -2.2, 1.2, -13.5, 60]] }],
      at: { 'front door L': 2.6, 'counter gate': 13.4, 'cash drawer': 17.4, 'vault door': 22.6, 'vault inner door': 25.0, 'safe door': 28.2, 'office door': 35.0, 'rear door': 42.2 } } });
  if (lamps) for (const [x, y, z, i, d] of [[-1.7, 3.0, -2.6, 14, 8], [-1.7, 3.0, -5.9, 17, 9], [1.4, 3.0, -3.4, 13, 8], [2.1, 2.35, -7.45, 15, 6], [1.95, .95, -6.95, 3, 4], [.3, 3.0, -11.3, 28, 11]]) { const l = new THREE.PointLight('#ffd29a', i * scale * scale, d * scale, 2); l.position.set(x, y, z); K.inner.add(l); }
  return K;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const none = Object.fromEntries(K.opens.map(o => [o.name, 0])), st = o => ({ open: { ...none, ...o } });
  const THREE_ = await import('three'), { seeInside } = await import('../lib/see_inside.js'); let X = null;      // made only for the last picture: its edge meshes are not the model's
  const F = await stage(ctx, K, { kind: 'yard', views: [
    { pos: [-10.5, 3.6, 13.5], look: [0, 3.0, -1.5], fov: 40, set: st() }, { pos: [-1.6, 1.8, 6.4], look: [-1.5, 2.0, 0], fov: 48, set: st({ 'front door L': 1 }) },
    { pos: [-14.5, 4.2, -18.0], look: [-1.0, 2.4, -9.0], fov: 42, set: st() }, { pos: [-2.4, 2.15, -.75], look: [.3, 1.15, -4.0], fov: 68, inside: true, half: 10, set: st() },
    { pos: [2.1, 1.75, -4.9], look: [1.55, .9, -7.8], fov: 52, inside: true, half: 10, set: st({ 'vault door': 1, 'vault inner door': 1, 'safe door': 1 }) }, { pos: [-2.4, 2.3, -9.15], look: [.7, .9, -12.0], fov: 70, inside: true, half: 10, set: st({ 'rear door': .6 }) },
    { pos: [-13.0, 12.5, 6.0], look: [.2, 1.4, -7.2], fov: 46, set: st() }] });
  const up = F.update.bind(F);
  return { ...F, update(t) { up(t); const on = Math.floor(t + 1e-6) === 6; if (on && !X) X = seeInside(THREE_, K, { shell: ['roof', 'ceiling', 'wall E'] }); if (X) X.set({ xray: on ? 1 : 0 }); } };
}
