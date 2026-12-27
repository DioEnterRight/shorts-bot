// props/ward_locker.js (Cons & Coins, on the Segment Zero engine): the bedside STEEL CUPBOARD of a government-hospital ward, full of medicine: pale green hammer paint, a drawer that slides (strips, a thermometer,
// a bandage, an ointment tin), a door hung on two pin hinges that opens on two shelves (own-brand cartons, foil strips, syrup bottles), tube legs in rubber shoes, a top with a bent gallery rail, a folded towel
// and a steel tumbler. Shapes: sz/ours/blender/ward_locker.py. Facts: sz/ours/models/proof/ward_locker/rounds.md. No real brand.
// Units: metres, y = 0 the floor, +Z = the front. .46 x .44, top face .792, with the towel and tumbler .90.
//   const K = await build(ctx, { scale = 1, parent }) → { group, set, opens, plain, dims, anchors, walk … }
//   K.set({ door: 0..1, drawer: 0..1, open: { 'cupboard door' | 'locker drawer': 0..1 } })
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_locker_mesh.js';
import { kit, own, painted, weave, measure, clamp, RAD } from './ward_kit.js';

export const DIM = { TOP: .792, W: .46, D: .444, DOOR: 110, RUN: .27 };

// [w, h, d, x, y, z, turn] as in ward_locker.py, then name, small line, band colour
const CARTONS = [
  [.100, .150, .055, -.130, .134, -.100, 6, 'PARACETAMOL', 'Tablets I.P. 500 mg', '#b02a20'], [.090, .120, .050, -.120, .134, -.020, -9, 'B-COMPLEX', 'with Vitamin C', '#c57616'],
  [.110, .045, .080, -.115, .134, .080, 7, 'ORS', 'Rehydration salts', '#1d6aa0'], [.080, .035, .070, -.112, .179, .082, -8, 'CALCIUM', '500 mg tablets', '#2d7a45'],
  [.105, .140, .050, -.135, .3725, -.110, -5, 'IRON + FOLIC', 'ACID TABLETS', '#2d7a45'], [.075, .100, .045, -.040, .3725, -.115, 8, 'ANTACID', 'chewable', '#6a3c8a'],
  [.095, .110, .060, .070, .3725, -.105, -4, 'COTTON WOOL', 'absorbent I.P. 100 g', '#1d6aa0'], [.120, .040, .075, -.105, .3725, .035, 10, 'GAUZE SWABS', 'sterile 10 x 10 cm', '#b02a20'], [.085, .038, .065, -.100, .4125, .032, -6, 'SYRINGES', '5 ml · 10 pcs', '#c57616']];
const SYRUPS = [[.060, -.090, .030, .150, .134, 'COUGH SYRUP'], [.130, -.060, .030, .150, .134, 'TONIC'], [.150, .045, .026, .122, .134, 'ANTACID GEL'], [.070, .030, .026, .122, .134, 'PARACETAMOL'], [.005, -.100, .028, .136, .134, 'LINCTUS'],
  [.158, -.085, .024, .105, .3725, 'IODINE'], [.150, .010, .022, .095, .3725, 'SPIRIT'], [.020, -.040, .022, .100, .3725, 'ZINC SYRUP']];

function carton(w, h, name, line, band, i) {
  const W = 512, H = Math.max(160, Math.round(512 * h / w));
  return painted(W, H, (c, _w, _h, R) => { c.fillStyle = i % 3 ? '#efe9d8' : '#f6f2e6'; c.fillRect(0, 0, W, H); c.fillStyle = band; c.fillRect(0, 0, W, H * .20); c.fillRect(0, H * .86, W, H * .06);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fbf6e8'; c.font = `700 ${Math.min(40, H * .12)}px Arial, sans-serif`; c.fillText('SITARA PHARMA', W / 2, H * .105, W - 40);
    c.fillStyle = '#1d1b18'; c.font = `900 ${Math.min(78, H * .26)}px Arial, sans-serif`; c.fillText(name, W / 2, H * .43, W - 36); c.fillStyle = band; c.font = `700 ${Math.min(42, H * .14)}px Arial, sans-serif`; c.fillText(line, W / 2, H * .64, W - 44);
    c.fillStyle = '#55504a'; c.font = `600 ${Math.min(28, H * .09)}px Arial, sans-serif`; c.fillText('Mfg. 04/2003  ·  Govt. supply, not for sale', W / 2, H * .78, W - 40);
    for (let k = 0; k < 26; k++) { const x = R() * W, y = R() * H, r = 8 + R() * 46, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(120,84,40,${.04 + R() * .09})`); g.addColorStop(1, 'rgba(120,84,40,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6); });
}
const syrup = name => painted(1024, 400, (c, w, h) => { c.fillStyle = '#f0e8cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#9a2a1f'; c.fillRect(0, 0, w, 56); c.fillRect(0, h - 40, w, 40); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const x of [256, 768]) { c.fillStyle = '#fbf2da'; c.font = '700 34px Arial, sans-serif'; c.fillText('SITARA PHARMA', x, 30, 460); c.fillStyle = '#1e1b17'; c.font = '900 72px Georgia, serif'; c.fillText(name, x, 162, 470); c.font = '700 38px Arial, sans-serif'; c.fillText('100 ml', x, 254, 420); c.fillText('Shake well before use', x, 316, 440); } });
// a paper label round a bottle: its two edges are turned in to the glass, so nobody looks behind it
function wrap(r, h) { const g = new THREE.LatheGeometry([[r * .985, -h / 2], [r + .0005, -h / 2], [r + .0005, h / 2], [r * .985, h / 2]].map(p => new THREE.Vector2(...p)), 48), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > .5 ? 1 : 0); return g; }
function hammer() { const t = painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2300; i++) { const x = R() * w, y = R() * h, r = 4 + R() * 9; const g = c.createRadialGradient(x - r * .2, y - r * .2, 0, x, y, r); g.addColorStop(0, 'rgba(40,40,40,.55)'); g.addColorStop(.75, 'rgba(120,120,120,.15)'); g.addColorStop(1, 'rgba(225,225,225,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }, [9, 9]); t.colorSpace = THREE.NoColorSpace; return t; }
// a white hand towel with two blue stripes
const cloth = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, w, h); for (const x of [70, 118, 390]) { c.fillStyle = 'rgba(40,86,140,.85)'; c.fillRect(x, 0, x === 118 ? 14 : 30, h); } weave(c, w, h, R, { thread: 4, a: .12, stains: 18 }); }, [5.2, 5.2]);
function terry() { const t = painted(256, 256, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = R() < .5 ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(R() * w, R() * h, .8 + R() * 1.5, 0, 7); c.fill(); } }, [22, 22]); t.colorSpace = THREE.NoColorSpace; return t; }

// a knock in old paint: the primer shows round bare dark steel with a little rust, the outline never the same twice
function chip(seed) {
  const cv = Lt.canvas(256, 256), c = cv.getContext('2d'), R = Lt.rng(seed); c.clearRect(0, 0, 256, 256);
  const blob = (r, col, rough) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, k = r * (1 - rough + R() * rough * 2); c[i ? 'lineTo' : 'moveTo'](128 + k * Math.cos(a), 128 + k * .9 * Math.sin(a)); } c.fill(); };
  blob(86, '#d6cfb4', .34); blob(62, '#4a3f37', .42); blob(36, '#2a2420', .5);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${R() < .6 ? '140,74,32' : '96,50,24'},${.4 + R() * .5})`; const a = R() * 6.3, d = R() * 58; c.beginPath(); c.arc(128 + d * Math.cos(a), 128 + d * Math.sin(a), 2 + R() * 6, 0, 7); c.fill(); }
  for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(74,63,55,.85)'; const a = R() * 6.3, d = 80 + R() * 40; c.beginPath(); c.arc(128 + d * Math.cos(a), 128 + d * Math.sin(a), 1 + R() * 5, 0, 7); c.fill(); }
  return Lt.tex(cv);
}

export async function build(ctx, { scale = 1, parent = null } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(); group.name = 'ward locker'; const inner = new THREE.Group(); inner.name = 'ward locker'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const gloss = (color, rough, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.3, ...o });
  const paint = own(S.paint('#b4c9b4', { wear: .34, gloss: .55 }), { bumpMap: hammer(), bumpScale: 1.0, age: { uAgK: [.36, .38, .75, 1] } });
  const card = c => own(S.kraft, { color: c });
  const mats = { paint, steel: own(S.steel, { color: '#c6cacc', normalMap: null, roughnessMap: null, roughness: .32, metalness: .86, envMapIntensity: 1.1, age: { uAgK: [.35, .25, .6, 1] } }), glass_th: gloss('#dce8e6', .08, { transparent: true, opacity: .5 }), red: gloss('#b4231a', .3), rubber: S.rubber, slot: S.slot,
    card_a: card('#e9e2cf'), card_b: card('#d6b98a'), card_c: card('#bcd0dc'), card_d: card('#cfdcc4'),
    amber: gloss('#6a2c07', .1), dark: gloss('#2a1006', .12), plastic: gloss('#e2ddcc', .34, { clearcoat: .4 }),
    foil: own(S.nickel, { color: '#d9dcdd', roughness: .40 }), blister: gloss('#c9d2d6', .12, { metalness: .65 }), pill: gloss('#d77f6b', .3), bandage: own(S.cotton, { color: '#eee9dc' }), tin: S.paint('#27557f', { wear: .5, gloss: .7 }),
    towel: new THREE.MeshPhysicalMaterial({ map: cloth(), roughness: .95, sheen: .6, sheenColor: new THREE.Color('#ffffff'), bumpMap: terry(), bumpScale: 2.0 }) };
  const P = unpack(MESH, mats, inner), node = P.nodes, door = node['cupboard door'], drawer = node['locker drawer'], home = drawer.position.z;
  // ── print ──
  const paper = map => new THREE.MeshPhysicalMaterial({ map, roughness: .6, clearcoat: .2 });
  CARTONS.forEach(([w, h, d, x, y, z, turn, name, line, band], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w - .006, h - .006), paper(carton(w, h, name, line, band, i))); const a = turn * RAD; m.position.set(x + Math.sin(a) * (d / 2 + .0006), y + h / 2, z + Math.cos(a) * (d / 2 + .0006)); m.rotation.y = a; m.name = 'printed label'; m.castShadow = false; m.receiveShadow = true; inner.add(m); });
  SYRUPS.forEach(([x, z, r, h, y, name], i) => { const m = new THREE.Mesh(wrap(r, h * .44), paper(syrup(name))); m.position.set(x, y + h * .36, z); m.rotation.y = -Math.PI / 2 + (i % 3 - 1) * .25; m.name = 'printed label'; m.receiveShadow = true; inner.add(m); });
  const seven = new THREE.Mesh(new THREE.PlaneGeometry(.031, .019), new THREE.MeshStandardMaterial({ map: painted(256, 160, c => { c.clearRect(0, 0, 256, 160); c.fillStyle = '#16130f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 82px Arial, sans-serif'; c.fillText('BED 7', 128, 84, 236); }), alphaTest: .2, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
  seven.position.set(0, .710 - drawer.position.y, .2067 - home); seven.name = 'printed label'; drawer.add(seven);

  // ── paint knocked off where hands, trolleys and mops reach: [x, y, z, width, height, turned to face (radians about y)] ──
  const chips = [chip(3), chip(11), chip(29)].map(map => new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: .2, roughness: .55, metalness: .25, polygonOffset: true, polygonOffsetFactor: -2 }));
  const knock = (into, from, list) => list.forEach(([x, y, z, w, h, ry = 0], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), chips[i % 3]); m.position.set(x - from[0], y - from[1], z - from[2]); m.rotation.y = ry; m.rotateZ(i * 2.1); m.name = 'paint chip'; m.receiveShadow = true; into.add(m); });
  knock(inner, [0, 0, 0], [[-.196, .7815, .2084, .034, .016], [.171, .7800, .2084, .022, .013], [-.022, .7790, .2084, .013, .010], [.085, .1300, .1919, .032, .018], [-.150, .1290, .1919, .022, .014],
    [-.2085, .170, .150, .046, .036, -Math.PI / 2], [-.2085, .480, .172, .016, .024, -Math.PI / 2], [.2085, .150, .120, .050, .038, Math.PI / 2], [.2085, .735, .168, .022, .018, Math.PI / 2], [.2085, .420, -.150, .018, .014, Math.PI / 2]]);
  knock(drawer, [0, drawer.position.y, home], [[-.1765, .6290, .2040, .026, .022], [.1740, .6320, .2040, .020, .018], [.072, .6500, .2040, .016, .012], [.178, .7360, .2040, .012, .014]]);
  knock(door, [-.189, .369, .204], [[.1700, .1580, .2040, .038, .030], [.1480, .3240, .2040, .024, .017], [-.1740, .1520, .2040, .022, .019], [.1780, .5820, .2040, .015, .022], [.020, .1495, .2040, .018, .012]]);
  const st = { door: 0, drawer: 0, open: {} }, opens = [];
  const pose = () => { door.rotation.y = -DIM.DOOR * RAD * clamp(st.open['cupboard door'] ?? st.door); drawer.position.z = home + DIM.RUN * clamp(st.open['locker drawer'] ?? st.drawer); };
  const set = (p = {}) => { if (p.door != null) { st.door = p.door; delete st.open['cupboard door']; } if (p.drawer != null) { st.drawer = p.drawer; delete st.open['locker drawer']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale);
  opens.push({ name: 'cupboard door', part: 'cupboard door', kind: 'hinge', motion: 'swing', source: 'A', limits: { deg: [0, DIM.DOOR] }, axis: [0, -1, 0], set: k => set({ open: { 'cupboard door': k } }),
    outline: [[-.182, .150, .204], [.182, .150, .204], [.182, .590, .204], [-.182, .590, .204]].map(V), eye: V([.02, .56, .86]), inside: ['cupboard walls', 'cupboard floor', 'middle shelf', 'upper floor', 'syrup bottles', 'carton 1', 'carton 2', 'carton 3', 'carton 5', 'carton 7', 'strips on the shelf'] });
  opens.push({ name: 'locker drawer', part: 'locker drawer', kind: 'slide', motion: 'slide', source: 'A', limits: { m: [0, DIM.RUN * scale] }, axis: [0, 0, 1], set: k => set({ open: { 'locker drawer': k } }),
    outline: [[-.1813, .6253, .204], [.1821, .6253, .204], [.1821, .7378, .204], [-.1813, .7378, .204]].map(V), eye: V([.0031, .90, .62]), inside: ['drawer box', 'strips', 'thermometer', 'bandage roll', 'ointment tin', 'upper floor', 'cupboard walls', 'locker top'] });
  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: { hinges: 'pin hinges screwed to the frame' }, drawn: { 'printed label': 'print on cartons, bottles and the number plate', 'paint chip': 'bare steel where the paint is knocked off' }, plain: 'one thing of the hospital ward: no rooms', dims: measure(group),
    anchors: { top: v(0, DIM.TOP, 0), shelf: v(0, .3725, 0), drawer: v(0, .66, .40), door: v(.15, .355, .24) },
    walk: { for: 1.4, legs: [{ name: 'the cupboard', keys: [[0, .80, 1.20, 1.25, 0, .46, 0, 36], [2.5, .16, .66, 1.12, -.04, .37, 0, 34], [5, -.02, .66, 1.05, -.02, .37, 0, 34], [7.5, .12, 1.22, .92, 0, .64, .22, 34], [9.5, .30, 1.15, .88, 0, .62, .20, 34]].map(k => [k[0], ...k.slice(1, 7).map(a => a * scale), k[7]]) }], at: { 'cupboard door': 2.4, 'locker drawer': 6.6 } } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = { 'cupboard door': 0, 'locker drawer': 0 };
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [.82, 1.15, 1.45], look: [0, .46, 0], fov: 32, set: { open: shut } }, { pos: [.18, .80, 1.28], look: [-.04, .42, 0], fov: 32, set: { open: { ...shut, 'cupboard door': 1 } } }, { pos: [.34, 1.34, .92], look: [0, .66, .16], fov: 30, set: { open: { ...shut, 'locker drawer': 1 } } }] });
}
