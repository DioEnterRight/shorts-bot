// props/ward_tray.js (Cons & Coins, on the Segment Zero engine): a stainless-steel WARD TRAY of an Indian government hospital: one pressed sheet with a rolled rim, on it a kidney dish with cotton balls (lifts off),
// an all-glass syringe (the plunger draws out), artery forceps (one arm opens on its screw joint) and two brown medicine bottles with paper labels and screw caps (lift off).
// The front right of the floor stays clear (10 cm across) for a carrom striker: anchors.landing. Shapes: sz/ours/blender/ward_tray.py. Facts: sz/ours/models/proof/ward_tray/rounds.md. No real brand.
// Units: metres, y = 0 underneath, +Z = the front. .36 x .26, rim .035 high, .071 to the caps.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, plain, dims, anchors, walk … }
//   K.set({ shake: 0..1, open: { 'kidney dish' | 'syringe plunger' | 'forceps arm' | 'bottle cap 1' | 'bottle cap 2': 0..1 } })   shake: one small rattle of the loose things, at rest at 0 and at 1
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_tray_mesh.js';
import { kit, own, painted, measure, clamp, RAD } from './ward_kit.js';

export const DIM = { W: .36, D: .26, H: .0712, FLOOR: .0036, CLEAR: .10, LIFT: .08, DRAW: .034, SPREAD: 18, CAP: .022 };

// a paper label, typed and stamped, a little yellowed and stained
function label(name, line, band) {
  return painted(1024, 300, (c, w, h, R) => {
    c.fillStyle = '#e9dfc4'; c.fillRect(0, 0, w, h); c.fillStyle = band; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#23201c';
    c.font = '700 30px Arial, sans-serif'; c.fillText('DISTRICT HOSPITAL', w / 2, 62, 420); c.font = '900 56px Georgia, serif'; c.fillText(name, w / 2, 130, 470);
    c.font = '700 30px Arial, sans-serif'; c.fillText(line, w / 2, 192, 440); c.fillStyle = '#a22a1e'; c.fillText('FOR EXTERNAL USE ONLY', w / 2, 236, 440);
    c.strokeStyle = '#23201c'; c.lineWidth = 3; c.strokeRect(w / 2 - 250, 36, 500, 228); c.fillStyle = '#23201c'; c.font = '700 26px Arial, sans-serif'; c.fillText('BATCH 0419', 120, 130); c.fillText('30 ml', 120, 176); c.fillText('WARD 3', w - 120, 130); c.fillText('BED 7', w - 120, 176);
    for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h, r = 6 + R() * 40, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(150,100,40,${.04 + R() * .10})`); g.addColorStop(1, 'rgba(150,100,40,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  });
}
// the graduations burnt on the barrel: ten marks a centimetre of bore, numbers every second one; the rest of the sleeve is cut away
function scale_() {
  const cv = Lt.canvas(1024, 512), c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 512); c.fillStyle = '#20262c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 34px Arial, sans-serif';
  for (let i = 0; i <= 20; i++) { const y = 46 + i * 21, big = i % 4 === 0; c.fillRect(big ? 172 : 196, y, big ? 90 : 46, 5); if (big && i) { c.save(); c.translate(312, y); c.rotate(Math.PI / 2); c.fillText(String(i / 2), 0, 0); c.restore(); } }
  c.fillRect(262, 46, 5, 425); c.save(); c.translate(372, 410); c.rotate(Math.PI / 2); c.fillText('10 ml', 0, 0); c.restore();
  const t = Lt.tex(cv); t.anisotropy = 8; return t;
}
function fibres() { const t = painted(256, 256, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, a = R() * 6.3, l = 4 + R() * 16; c.strokeStyle = R() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * .5 * Math.cos(a + .7), y + l * .5 * Math.sin(a + .7), x + l * Math.cos(a), y + l * Math.sin(a)); c.stroke(); } }, [3, 2]); t.colorSpace = THREE.NoColorSpace; return t; }

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(), inner = new THREE.Group(); group.name = 'ward tray'; inner.name = 'ward tray'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const glass = (color, opacity, rough, o = {}) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.7, depthWrite: false, ...o });
  const fz = fibres();
  const mats = {
    steel: own(S.steel, { color: '#ccd0d2', roughness: .27, envMapIntensity: 1.2, age: { uAgK: [.35, .30, .7, 1] } }),
    dish: own(S.steel, { color: '#dfe2e3', roughness: .20, envMapIntensity: 1.25, age: { uAgK: [.30, .25, .8, 1] } }),
    nickel: own(S.nickel, { color: '#c6c5c0', roughness: .22, envMapIntensity: 1.2 }),
    slot: S.slot,
    glass: glass('#d9ecee', .24, .03), ground: glass('#eef3f2', .62, .42, { clearcoat: .4, depthWrite: true }),
    glass_brown: glass('#8a3d0a', .74, .06, { depthWrite: true }),
    medicine: new THREE.MeshPhysicalMaterial({ color: '#2b0f04', roughness: .16, clearcoat: 1 }),
    cotton: new THREE.MeshPhysicalMaterial({ color: '#f4f1e9', roughness: .96, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: .8, bumpMap: fz, bumpScale: 1.6, envMapIntensity: .8 }),
    cap_black: own(S.enamel_black, { roughness: .34 }), cap_white: own(S.enamel_white, { color: '#e8e4d8', roughness: .34 }),
  };
  const P = unpack(MESH, mats, inner), node = P.nodes;
  // ── print: two labels and the syringe's scale ──
  const paper = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: .66, clearcoat: .15, ...o });
  [['TINCTURE IODINE', 'I.P.  2 % w/v', '#8a2b1c'], ['GENTIAN VIOLET', 'PAINT I.P.  0.5 %', '#4a2a6e']].forEach(([n, l, b], i) => {
    const b_ = node[`medicine bottle ${i + 1}`], L = new THREE.Mesh(new THREE.CylinderGeometry(.01868, .01868, .0300, 56, 1, true).translate(0, .0232, 0), paper(label(n, l, b)));
    L.rotation.y = Math.PI + (i ? -.22 : .12); L.name = 'printed label'; L.castShadow = L.receiveShadow = true; b_.add(L);
  });
  const sc = new THREE.Mesh(new THREE.CylinderGeometry(.00868, .00868, .0700, 48, 1, true).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: scale_(), alphaTest: .45, roughness: .4, side: THREE.DoubleSide }));
  sc.position.set(0, DIM.FLOOR + .0121, 0); sc.rotation.x = -1.15; sc.name = 'printed scale'; node['glass syringe'].add(sc);

  // ── what moves ──
  const home = {}; for (const n in node) home[n] = node[n].position.clone();
  const st = { shake: 0, open: {} }, opens = [], k_ = n => clamp(st.open[n] ?? 0);
  const LOOSE = ['kidney dish', 'glass syringe', 'steel forceps', 'medicine bottle 1', 'medicine bottle 2', 'cotton ball 1', 'cotton ball 2', 'cotton ball 3'];
  const pose = () => {
    const s = clamp(st.shake), env = s > 0 && s < 1 ? Math.sin(Math.PI * s) * (1 - .45 * s) : 0;
    LOOSE.forEach((n, i) => { const g = node[n], w = 2 * Math.PI * s, light = n.startsWith('cotton') ? 1.8 : n.startsWith('medicine') ? .7 : 1;
      g.position.copy(home[n]); g.position.x += env * light * .0016 * Math.sin(w * (5 + (i % 3)) + i * 1.7); g.position.z += env * light * .0011 * Math.sin(w * (4 + (i % 4)) + i * .9); g.position.y += env * light * .0022 * Math.abs(Math.sin(w * (3 + (i % 3)) + i));
      g.rotation.set(0, env * light * .035 * Math.sin(w * (4 + (i % 2)) + i * 2.3), 0); });
    node['kidney dish'].position.y += DIM.LIFT * k_('kidney dish');
    node['syringe plunger'].position.x = home['syringe plunger'].x + DIM.DRAW * k_('syringe plunger');
    node['forceps arm'].rotation.y = DIM.SPREAD * RAD * k_('forceps arm');
    for (const i of [1, 2]) node[`bottle cap ${i}`].position.y = home[`bottle cap ${i}`].y + DIM.CAP * k_(`bottle cap ${i}`);
  };
  const set = (p = {}) => { if (p.shake != null) st.shake = p.shake; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const add = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'kidney dish', kind: 'push', motion: 'lifted off the tray', limits: { m: [0, DIM.LIFT * scale] }, axis: [0, 1, 0] });
  add({ name: 'syringe plunger', kind: 'push', motion: 'drawn out of the barrel', limits: { m: [0, DIM.DRAW * scale] }, axis: [1, 0, 0] });
  add({ name: 'forceps arm', kind: 'turn', at: 'end', min: 15, motion: 'opens on its screw joint', limits: { deg: [0, DIM.SPREAD] }, axis: [0, 1, 0] });
  for (const i of [1, 2]) add({ name: `bottle cap ${i}`, kind: 'push', motion: 'screwed off and lifted (only the lift is shown)', limits: { m: [0, DIM.CAP * scale] }, axis: [0, 1, 0] });
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  pose();
  const api = { group, set, state: st, opens, sections: [], grips: [], plain: 'one thing of the hospital ward: no rooms', fixed: {}, drawn: { 'printed label': 'paper stuck on the bottle', 'printed scale': 'graduations burnt onto the barrel' },
    dims: measure(group), anchors: { landing: v(.080, DIM.FLOOR, .038), middle: v(0, DIM.FLOOR, 0), rim: v(0, .035, .130), dish: v(-.060, .033, -.050) },
    walk: { for: .9, legs: [{ name: 'over the tray', keys: [[0, .02, .46, .42, 0, .01, 0, 34], [2, -.14, .26, .25, -.05, .01, .02, 34], [4, -.17, .24, .23, -.06, .01, .03, 34], [6, -.03, .30, .30, -.05, .03, -.04, 34], [8, .17, .25, .22, .08, .05, -.06, 34], [10, .20, .24, .24, .08, .04, -.05, 36]].map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) }],
      at: { 'syringe plunger': 1.8, 'forceps arm': 3.8, 'kidney dish': 5.8, 'bottle cap 1': 7.6, 'bottle cap 2': 9.0 } } };
  return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { 'kidney dish': 0, 'syringe plunger': 0, 'forceps arm': 0, 'bottle cap 1': 0, 'bottle cap 2': 0 };
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [.10, .44, .46], look: [0, .012, .004], fov: 32, set: { open: rest } },
    { pos: [-.17, .21, .24], look: [-.052, .012, .016], fov: 30, set: { open: { ...rest, 'syringe plunger': 1, 'forceps arm': 1 } } },
    { pos: [.27, .20, .25], look: [.035, .030, -.035], fov: 33, set: { open: { ...rest, 'kidney dish': .55, 'bottle cap 2': 1 } } }] });
}
