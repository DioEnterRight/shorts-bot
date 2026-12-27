// props/hand_stamp.js (Cons & Coins, on the Segment Zero engine): a RUBBER HAND STAMP of the 1890s: a turned wooden handle (round head, waisted neck), a brass ferrule,
// a wooden block, a soft rubber cushion under it and the rubber type on the cushion (US patent 483,343 of 1892: body with a handle, rubber cushion, rubber type).
// Facts and what is assumed: sz/ours/models/proof/hand_stamp/rounds.md.
// Units: metres. ORIGIN = the middle of the handle's head, where the palm closes (grip 'handle' of lib/staging.js track); the rubber face is DROP x scale below it. Stays upright.
//   const O = build(ctx, { scale = 1.4, text = ['TICKET', 'OFFICE'], parent }) → { group, set, grips, dims }
//   O.set({ lie: 0..1 })  tips it on to its back, the rubber face forward (for a look at the type; a film leaves it at 0)
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { K, mesh, paint, sheet, specks, rig } from './desk_kit.js';

const { G } = M;
export const DROP = .078;                 // real metres: handle's head to rubber face
export const STAMP_DROP = DROP * K;

export function build(ctx, { scale = K, text = ['TICKET', 'OFFICE'], parent = null } = {}) {
  const { group, inner } = rig('stamp', scale, parent);
  const grain = (base, dark) => sheet(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${dark},${.12 + .2 * ((i * 7) % 5) / 5})`; c.lineWidth = 1 + (i % 3); c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, i * 3.8 + 5 * Math.sin(x / 41 + i * .7) + 2 * Math.sin(x / 13 + i)); c.stroke(); } specks(c, w, h, 900, `rgba(${dark},.3)`, 1, 5); });
  const varnish = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: .34, clearcoat: .6, clearcoatRoughness: .22, envMapIntensity: .8 });
  const handleWood = varnish(grain('#7a4424', '40,16,6')), blockWood = varnish(grain('#8a5630', '52,26,10')), brass = M.brass(.3);
  // the handle: one turned piece (profile bottom to top, so the lathe's faces look outward)
  const handle = mesh(G.lathe([[0, -.056], [.0115, -.056], [.0112, -.0525], [.0082, -.046], [.0065, -.035], [.0066, -.027], [.0075, -.019], [.0102, -.0125], [.0112, -.0112], [.0098, -.0098], [.0154, -.0052], [.0169, .0012], [.0158, .0082], [.0112, .0135], [.0055, .0162], [0, .017]], 40), handleWood, 'handle');
  inner.add(handle);
  // the ferrule that holds it in the block, two beads
  inner.add(mesh(G.lathe([[0, -.0615], [.0128, -.0615], [.0135, -.0602], [.0126, -.059], [.0124, -.0577], [.0133, -.0567], [.0122, -.0556], [0, -.0556]], 32), brass, 'ferrule'));
  inner.add(mesh(G.rbox(.062, .011, .04, .0028), blockWood, 'stamp block', 0, -.067));
  // two brass screws in the block's top
  for (const x of [-.022, .022]) inner.add(mesh(G.lathe([[0, 0], [.0028, 0], [.0022, .0008], [0, .0011]], 16), brass, 'screw', x, -.0616, 0), mesh(new THREE.BoxGeometry(.0044, .0002, .0006), M.iron(.5), 'screw', x, -.06045, 0));
  // the soft cushion, then the thin die with the raised type: all of it reaches -.078
  const cushion = M.matte('#8e2f26', .92), rubber = M.matte('#3b2028', .88);
  inner.add(mesh(G.rbox(.060, .003, .038, .0012), cushion, 'rubber cushion', 0, -.0739));
  const face = paint(512, 330, (c, w, h) => { c.fillStyle = '#4a2c34'; c.fillRect(0, 0, w, h); c.save(); c.translate(w, 0); c.scale(-1, 1);      // cast in mirror writing
    c.strokeStyle = '#7a48a0'; c.lineWidth = 16; c.strokeRect(22, 22, w - 44, h - 44); c.fillStyle = '#8a55b4'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 92px Georgia, serif'; text.forEach((t, i) => c.fillText(t, w / 2, h * (.34 + .34 * i), w - 90)); c.restore(); specks(c, w, h, 900, 'rgba(30,8,40,.35)', 3, 9); }, { roughness: .7 });
  inner.add(mesh(new THREE.BoxGeometry(.058, .0016, .036), [rubber, rubber, rubber, face, rubber, rubber], 'rubber type', 0, -.0762));
  const bar = (w, d, x, z) => inner.add(mesh(new THREE.BoxGeometry(w, .0012, d), rubber, 'rubber type', x, -.0774, z));
  bar(.054, .0022, 0, .0152); bar(.054, .0022, 0, -.0152); bar(.0022, .0282, .0259, 0); bar(.0022, .0282, -.0259, 0);
  for (const [z, n] of [[.0062, 6], [-.0062, 6]]) for (let i = 0; i < n; i++) bar(.0052, .0078, (i - (n - 1) / 2) * .0072, z);

  // lying on its back edge for a look at the face: how far it must rise to rest where it stood
  const lift = (() => { inner.rotation.x = -1.75; group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(inner); inner.rotation.x = 0; group.updateMatrixWorld(true); return -DROP * scale - b.min.y; })();
  const set = ({ lie } = {}) => { if (lie != null) { inner.rotation.x = -1.75 * lie; inner.position.y = lift * lie; } return api; };
  const api = { group, set, opens: [], sections: [], plain: 'a hand stamp: one thing, no rooms, nothing on it opens', fixed: { handle: 'one turned piece of wood, glued into the block', screw: 'screwed home' }, drawn: {},
    grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], dims: { w: .062 * scale, d: .04 * scale, h: .095 * scale, drop: DROP * scale } };
  return api;
}

// for the film: the Group itself, named as its lines.json "shows"
export const stamp = ctx => build(ctx).group;

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [.22, .06, .36], look: [0, -.042, 0], fov: 28, set: { lie: 0 } }, { pos: [.40, -.02, .04], look: [0, -.042, 0], fov: 26, set: { lie: 0 } },
    { pos: [-.18, .17, .26], look: [0, -.04, 0], fov: 28, set: { lie: 0 } }, { pos: [.06, .05, .40], look: [0, -.05, 0], fov: 26, set: { lie: 1 } }] });
}
