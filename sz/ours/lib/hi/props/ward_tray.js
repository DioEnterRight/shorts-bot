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
const ASIDE = { 1: [-.028, -.0558, .025], 2: [.008, -.0558, .037] }, ease = k => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };   // where a cap lies when its bottle is open

// a paper label, typed and stamped, a little yellowed and stained
function label(name, line, band) {
  return painted(1024, 300, (c, w, h, R) => {
    c.fillStyle = '#e9dfc4'; c.fillRect(0, 0, w, h); c.fillStyle = band; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#23201c';
    c.font = '700 30px Arial, sans-serif'; c.fillText('DISTRICT HOSPITAL', w / 2, 62, 300); c.font = '900 56px Georgia, serif'; c.fillText(name, w / 2, 130, 330);
    c.font = '700 30px Arial, sans-serif'; c.fillText(line, w / 2, 192, 300); c.fillStyle = '#a22a1e'; c.fillText('FOR EXTERNAL USE ONLY', w / 2, 236, 330);
    c.strokeStyle = '#23201c'; c.lineWidth = 3; c.strokeRect(w / 2 - 182, 36, 364, 228); c.fillStyle = '#23201c'; c.font = '700 26px Arial, sans-serif'; c.fillText('BATCH 0419', 120, 130); c.fillText('30 ml', 120, 176); c.fillText('WARD 3', w - 120, 130); c.fillText('BED 7', w - 120, 176);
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

// fine short scratches from years of boiling and scouring, as a height picture (12 cm a repeat)
function scratches() { const t = painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const x = R() * w, y = R() * h, a = R() * 6.3, l = 3 + R() * R() * 34; c.strokeStyle = R() < .55 ? `rgba(225,225,225,${.2 + R() * .45})` : `rgba(40,40,40,${.2 + R() * .45})`; c.lineWidth = .7 + R() * .8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * .5 * Math.cos(a + .3), y + l * .5 * Math.sin(a + .3), x + l * Math.cos(a), y + l * Math.sin(a)); c.stroke(); }
  for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 14 + R() * 60, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < .5 ? '150,150,150' : '105,105,105'},.5)`); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }, [8.3, 8.3]); t.colorSpace = THREE.NoColorSpace; return t; }

// what boiling and scouring leave on a tray: pale water marks, dull patches, fine scratches that show in the reflections only (tone = the colour's picture, else the roughness's)
function usedFloor(tone) { const t = painted(1024, 1024, (c, w, h, R) => { c.fillStyle = tone ? '#f0f0f0' : '#8c8c8c'; c.fillRect(0, 0, w, h);
    const spots = (n, draw) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, r = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) draw(x + dx, y + dy, r); } };
    spots(60, (x, y, q) => { const r = 24 + q * 120, g = c.createRadialGradient(x, y, 0, x, y, r), col = q < .5 ? (tone ? '146,134,112' : '238,238,238') : (tone ? '255,255,255' : '60,60,60'); g.addColorStop(0, `rgba(${col},${tone ? .24 : .7})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); });
    spots(46, (x, y, q) => { const r = 9 + q * 34; c.strokeStyle = tone ? 'rgba(255,255,255,.55)' : 'rgba(230,230,230,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, q * 23, q * 23 + 1.2 + (q * 7 % 1) * 2.8); c.stroke(); });
    if (!tone) spots(900, (x, y, q) => { const a = .35 + (q - .5) * .7, l = 8 + q * 46; c.strokeStyle = q < .5 ? 'rgba(40,40,40,.45)' : 'rgba(220,220,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); c.stroke(); }); }, [4.2, 4.2]);
  if (!tone) t.colorSpace = THREE.NoColorSpace; return t; }

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(), inner = new THREE.Group(); group.name = 'ward tray'; inner.name = 'ward tray'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const glass = (color, opacity, rough, o = {}) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.7, depthWrite: false, ...o });
  const fz = fibres(), nicks = scratches(), used = o => own(S.steel, { normalMap: null, roughnessMap: null, bumpMap: nicks, bumpScale: .22, envMapIntensity: 1.05, age: { uAgK: [.30, .22, .55, 1] }, ...o });
  const mats = {
    // used stainless: S.steel without its long brush streaks, only fine short scratches
    steel: used({ color: '#c2c7ca', map: usedFloor(true), roughness: .66, roughnessMap: usedFloor(false), metalness: .84 }), dish: used({ color: '#cdd3d6', roughness: .34, metalness: .82 }), nickel: used({ color: '#c6cbce', roughness: .30, metalness: .88 }),
    slot: S.slot,
    // the old all-glass syringe: a clear barrel and a blue glass piston
    glass: glass('#e2f0f4', .11, .03, { envMapIntensity: .7 }), ground: glass('#5d86bd', .58, .22, { depthWrite: true }),
    glass_brown: new THREE.MeshPhysicalMaterial({ color: '#35170a', roughness: .07, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.6 }),
    medicine: new THREE.MeshPhysicalMaterial({ color: '#160802', roughness: .16, clearcoat: 1 }),
    cotton: new THREE.MeshPhysicalMaterial({ color: '#f4f1e9', roughness: .96, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: .8, bumpMap: fz, bumpScale: 4.5, envMapIntensity: .8 }),
    cap_black: own(S.enamel_black, { roughness: .34 }), cap_white: own(S.enamel_white, { color: '#e8e4d8', roughness: .34 }),
  };
  const P = unpack(MESH, mats, inner), node = P.nodes;
  // the shine of the barrel: reflections only, added on top
  const barrel = node['glass syringe'].children.find(m => m.isMesh && m.material === mats.glass);
  if (barrel) { const g = new THREE.Mesh(barrel.geometry, new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: .08, clearcoat: 1, envMapIntensity: .3, opacity: .3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.name = 'barrel shine'; g.renderOrder = 3; node['glass syringe'].add(g); }
  // the cotton's loose fibres: hundreds of fine curled hairs standing off each ball
  { const hair = new THREE.TubeGeometry(new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(.85, .45, -.35), new THREE.Vector3(-.55, .75, .60), new THREE.Vector3(.35, .55, .25)), 5, .015, 3).scale(.003, .003, .003), m = new THREE.MeshStandardMaterial({ color: '#ece9e0', roughness: 1, emissive: '#22201c' }), R = Lt.rng(19), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M4 = new THREE.Matrix4();
    for (const i of [1, 2, 3]) { const ball = node[`cotton ball ${i}`], src = ball.children.find(c => c.isMesh), p = src.geometry.attributes.position, n = src.geometry.attributes.normal, H = new THREE.InstancedMesh(hair, m, 300);
      for (let k = 0; k < 300; k++) { let v = Math.floor(R() * p.count); for (let j = 0; j < 8 && n.getY(v) < -.2; j++) v = Math.floor(R() * p.count);   // none underneath: the ball rests there
        const at = new THREE.Vector3().fromBufferAttribute(p, v), nr = new THREE.Vector3().fromBufferAttribute(n, v).normalize(), L = .0022 + R() * .0030; q.setFromUnitVectors(up, nr); q2.setFromAxisAngle(nr, R() * 6.3); q.premultiply(q2); M4.compose(at.addScaledVector(nr, -.0004), q, new THREE.Vector3(L, L, L).divideScalar(.003)); /* the hair's own shape is at its real size: the checks read it unscaled */ H.setMatrixAt(k, M4); }
      H.name = 'cotton fibres'; H.computeBoundingSphere(); H.computeBoundingBox(); ball.add(H); } }
  // ── print: two labels and the syringe's scale ──
  const paper = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: .66, clearcoat: .15, ...o });
  [['TINCTURE IODINE', 'I.P.  2 % w/v', '#8a2b1c'], ['GENTIAN VIOLET', 'PAINT I.P.  0.5 %', '#4a2a6e']].forEach(([n, l, b], i) => {
    const b_ = node[`medicine bottle ${i + 1}`], L = new THREE.Mesh(new THREE.CylinderGeometry(.01868, .01868, .0300, 56, 1, true).translate(0, .0232, 0), paper(label(n, l, b)));
    L.rotation.y = Math.PI - (i ? .62 : .52); L.name = 'printed label'; L.castShadow = L.receiveShadow = true; b_.add(L);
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
    for (const i of [1, 2]) { const n = `bottle cap ${i}`, k = k_(n), up = ease(k / .3), over = ease((k - .25) / .45), down = ease((k - .65) / .35), [dx, dy, dz] = ASIDE[i];   /* off the neck, over the shoulder, down onto the tray beside its bottle */
      node[n].position.set(home[n].x + dx * over, home[n].y + DIM.CAP * up * (1 - down) + dy * down, home[n].z + dz * over); }
  };
  const set = (p = {}) => { if (p.shake != null) st.shake = p.shake; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const add = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'kidney dish', kind: 'push', motion: 'lifted off the tray', limits: { m: [0, DIM.LIFT * scale] }, axis: [0, 1, 0] });
  add({ name: 'syringe plunger', kind: 'push', motion: 'drawn out of the barrel', limits: { m: [0, DIM.DRAW * scale] }, axis: [1, 0, 0] });
  add({ name: 'forceps arm', kind: 'turn', at: 'end', min: 15, motion: 'opens on its screw joint', limits: { deg: [0, DIM.SPREAD] }, axis: [0, 1, 0] });
  for (const i of [1, 2]) { const v = new THREE.Vector3(...ASIDE[i]), d = v.length(); add({ name: `bottle cap ${i}`, kind: 'push', motion: 'taken off and laid beside the bottle', limits: { m: [0, d * scale] }, axis: v.divideScalar(d).toArray() }); }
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
    { pos: [.30, 1.02, .78], look: [0, .012, .004], fov: 34, set: { open: rest } },
    { pos: [-.22, .42, .40], look: [-.055, .012, .022], fov: 34, set: { open: { ...rest, 'syringe plunger': 1, 'forceps arm': 1 } } },
    { pos: [-.36, .50, .62], look: [0, .040, -.030], fov: 36, set: { open: { ...rest, 'bottle cap 2': 1 } } }] });
}
