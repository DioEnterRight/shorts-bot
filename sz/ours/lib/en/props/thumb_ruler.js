// props/thumb_ruler.js (Cons & Coins, on the Segment Zero engine): a joiner's 12-inch BOXWOOD RULE with brass caps and a brass slide with a ribbed thumb rest. Shapes: sz/ours/blender/thumb_ruler.py.
// Facts: sz/ours/models/proof/thumb_ruler/rounds.md. Takes the place of made/thumb_ruler.
// Units: metres, y = 0 underneath, +Z = the edge with the inches, zero at -X. .305 x .038 x .016.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, inches, dims, anchors, walk }     K.set({ slide: 0..1 })   K.inches(n) puts the sight over n inches (2.5 .. 9.5)
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import * as MESH from './thumb_ruler_mesh.js';
import { kit, own, thing } from './hand_kit.js';

const L = .3048, X0 = -.090, RUN = .180, INK = '#1b130b';
// the engraving: inches in sixteenths along the front, centimetres along the back; the rest of the sheet is cut away
function engraved() {
  const PX = 13400, W = 4084, H = 270, cv = Lt.canvas(W, H), c = cv.getContext('2d'); c.clearRect(0, 0, W, H); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; const m = x => (x + L / 2) * W / L;
  for (let i = 12; i <= 180; i++) { const x = m(-L / 2 + i * .0254 / 16), l = i % 16 === 0 ? 92 : i % 8 === 0 ? 68 : i % 4 === 0 ? 50 : i % 2 === 0 ? 36 : 25; c.fillRect(x - 2.5, H - l, 5, l); if (i % 16 === 0) { c.font = '700 74px Georgia, serif'; c.fillText(String(i / 16), x + (i / 16 > 9 ? 48 : 30), H - 74); } }
  for (let i = 12; i <= 292; i++) { const x = m(-L / 2 + i * .001), l = i % 10 === 0 ? 62 : i % 5 === 0 ? 44 : 24; c.fillRect(x - 2, 0, 4, l); if (i % 10 === 0) { c.font = '700 42px Georgia, serif'; c.fillText(String(i / 10), x, 84); } }
  c.font = '700 38px Georgia, serif'; c.fillText('BOXWOOD   ·   WARRANTED TRUE', m(.060), 140); const t = Lt.tex(cv); t.anisotropy = 16; return t;
}
export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx);
  const K = thing('thumb ruler', { MESH, mats: { box: own(S.oak, { color: '#8d7c5c', roughness: .55 }), brass: own(S.brass, { roughness: S.brass.roughness * 1.5, envMapIntensity: .85 }), slot: S.slot }, parent, scale, moves: [{ name: 'thumb slide', key: 'slide', m: RUN, axis: [1, 0, 0], motion: 'pushed along the rule with the thumb' }],
    fixed: { 'brass cap': 'riveted to the ends of the rule' }, drawn: { 'engraved scale': 'engraving filled with ink' }, grips: [{ name: 'thumb rest', part: 'thumb slide', kind: 'knob', at: new THREE.Vector3(X0, .0142, -.0138) }], anchors: { thumb: [X0, .0142, -.0138], zero: [-L / 2, .006, .015] },
    walk: { legs: [{ name: 'along the rule', keys: [[0, -.16, .20, .26, -.03, .004, 0, 38], [2.8, -.26, .16, .17, 0, .004, 0, 38], [5.2, -.26, .17, .18, .01, .004, 0, 38], [7.5, .15, .11, .15, .09, .006, 0, 36], [9.5, .25, .12, .11, .07, .005, 0, 36], [11.5, .10, .24, .30, .02, .004, 0, 40]] }], at: { 'thumb slide': 3.4 } } });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(L - .024, .0202).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: engraved(), alphaTest: .4, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
  { const u = s.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, .012 / L + u.getX(i) * (1 - .024 / L)); }
  s.position.set(0, .00626, 0); s.name = 'engraved scale'; s.receiveShadow = true; K.inner.add(s);
  K.inches = n => K.set({ slide: (-L / 2 + n * .0254 - X0) / RUN }); return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [-.27, .20, .20], look: [-.02, .002, 0], fov: 36, set: { slide: 0 } }, { pos: [-.135, .105, .130], look: [-.085, .006, 0], fov: 34, set: { slide: 0 } }, { pos: [.21, .125, .15], look: [.06, .006, 0], fov: 34, set: { slide: .85 } }] });
}
