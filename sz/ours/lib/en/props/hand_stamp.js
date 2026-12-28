// props/hand_stamp.js (Cons & Coins, on the Segment Zero engine): a RUBBER HAND STAMP of the 1890s: a turned wooden handle (round head, waisted neck), a brass ferrule,
// a wooden block, a soft rubber cushion under it and the rubber type on the cushion (US patent 483,343 of 1892: body with a handle, rubber cushion, rubber type).
// Facts and what is assumed: sz/ours/models/proof/hand_stamp/rounds.md.
// Units: metres. ORIGIN = the handle's neck under the knob, where the fingers close (the knob stands above the fist) (grip 'handle' of lib/staging.js track); the rubber face is DROP x scale below it. Stays upright.
//   const O = build(ctx, { scale = 1.4, parent }) → { group, set, grips, dims }
//   O.set({ lie: 0..1 })  tips it on to its back, the rubber face forward (for a look at the type; a film leaves it at 0)
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { K, mesh, paint, sheet, specks, rig } from './desk_kit.js';

const { G } = M;
export const NECK = .024;                 // real metres: from the middle of the handle's head down to its neck
export const DROP = .078 - NECK;          // real metres: the neck to the rubber face
export const STAMP_DROP = DROP * K;
// the type's letters, 5 x 7 dots, a row's dots as the bits of a number (only the letters of TICKET OFFICE)
const DOTS = { T: [31, 4, 4, 4, 4, 4, 4], I: [14, 4, 4, 4, 4, 4, 14], C: [14, 17, 16, 16, 16, 17, 14], K: [17, 18, 20, 24, 20, 18, 17], E: [31, 16, 16, 30, 16, 16, 31], O: [14, 17, 17, 17, 17, 17, 14], F: [31, 16, 16, 30, 16, 16, 16] };
const LINES = ['TICKET', 'OFFICE'];

// raised type as one mesh. Laid out as the print reads from above (x the line, -z the first line), so seen from under the stamp it is mirror writing, as cast type is
const letters = () => { const px = .00115, pz = .00135, pos = [], nor = [];
  LINES.forEach((t, line) => [...t].forEach((ch, i) => DOTS[ch].forEach((bits, r) => { for (let c = 0; c < 5; c++) { if (!(bits & 16 >> c)) continue; let n = 1; while (c + n < 5 && bits & 16 >> (c + n)) n++;
    const g = new THREE.BoxGeometry(n * px, .0012, pz).translate((i * 6 + c + n / 2 - (t.length * 6 - 1) / 2) * px, -.0774, (line ? .0068 : -.0068) + (r - 3) * pz).toNonIndexed(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c += n; } })));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return geo; };

export function build(ctx, { scale = K, parent = null } = {}) {
  const { group, inner } = rig('stamp', scale, parent);
  const grain = (base, dark) => sheet(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${dark},${.12 + .2 * ((i * 7) % 5) / 5})`; c.lineWidth = 1 + (i % 3); c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, i * 3.8 + 5 * Math.sin(x / 41 + i * .7) + 2 * Math.sin(x / 13 + i)); c.stroke(); } specks(c, w, h, 900, `rgba(${dark},.3)`, 1, 5); });
  const varnish = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: .34, clearcoat: .6, clearcoatRoughness: .22, envMapIntensity: .8 });
  const handleWood = varnish(grain('#7a4424', '40,16,6')), blockWood = varnish(grain('#8a5630', '52,26,10')), brass = M.brass(.3);
  // the handle: one turned piece (profile bottom to top, so the lathe's faces look outward)
  // (the profile is run through a spline: a lathe on the bare points shows the head as a stack of flat rings)
  const turned = new THREE.SplineCurve([[.0112, -.0525], [.0082, -.046], [.0065, -.035], [.0066, -.027], [.0075, -.019], [.0102, -.0125], [.0112, -.0112], [.0098, -.0098], [.0154, -.0052], [.0169, .0012], [.0158, .0082], [.0112, .0135], [.0055, .0162], [0, .017]].map(p => new THREE.Vector2(...p))).getPoints(96);
  const handle = mesh(G.lathe([[0, -.056], [.0115, -.056], ...turned.map(p => [Math.max(0, p.x), p.y])], 64), handleWood, 'handle');
  inner.add(handle);
  // the ferrule that holds it in the block, two beads
  inner.add(mesh(G.lathe([[0, -.0615], [.0128, -.0615], [.0135, -.0602], [.0126, -.059], [.0124, -.0577], [.0133, -.0567], [.0122, -.0556], [0, -.0556]], 32), brass, 'ferrule'));
  inner.add(mesh(G.rbox(.062, .011, .04, .0028), blockWood, 'stamp block', 0, -.067));
  // two brass screws in the block's top
  for (const x of [-.022, .022]) inner.add(mesh(G.lathe([[0, 0], [.0028, 0], [.0022, .0008], [0, .0011]], 16), brass, 'screw', x, -.0616, 0), mesh(new THREE.BoxGeometry(.0044, .0002, .0006), M.iron(.5), 'screw', x, -.06045, 0));
  // the soft cushion, then the thin die with the raised type: all of it reaches -.078
  const cushion = M.matte('#8e2f26', .92), rubber = M.matte('#3b2028', .88);
  inner.add(mesh(G.rbox(.060, .003, .038, .0012), cushion, 'rubber cushion', 0, -.0739));
  const inked = paint(256, 165, (c, w, h) => { c.fillStyle = '#4a2c3c'; c.fillRect(0, 0, w, h); specks(c, w, h, 900, 'rgba(110,60,150,.4)', 3, 9); }, { roughness: .7 });
  inner.add(mesh(new THREE.BoxGeometry(.058, .0016, .036), [rubber, rubber, rubber, inked, rubber, rubber], 'rubber type', 0, -.0762));
  const bar = (w, d, x, z) => inner.add(mesh(new THREE.BoxGeometry(w, .0012, d), rubber, 'rubber type', x, -.0774, z));
  bar(.054, .0022, 0, .0152); bar(.054, .0022, 0, -.0152); bar(.0022, .0282, .0259, 0); bar(.0022, .0282, -.0259, 0);      // a raised rule round the words
  inner.add(mesh(letters(), M.matte('#9a66c6', .5), 'rubber type'));

  for (const c of inner.children) c.position.y += NECK;   // the parts above are laid out from the head's middle

  // lying on its back edge for a look at the face: how far it must rise to rest where it stood
  const lift = (() => { inner.rotation.set(-1.75, Math.PI, 0); group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(inner); inner.rotation.set(0, 0, 0); group.updateMatrixWorld(true); return -DROP * scale - b.min.y; })();
  const set = ({ lie } = {}) => { if (lie != null) { inner.rotation.set(-1.75 * lie, Math.PI * lie, 0); inner.position.y = lift * lie; } return api; };
  const api = { group, set, opens: [], sections: [], plain: 'a hand stamp: one thing, no rooms, nothing on it opens', fixed: { handle: 'one turned piece of wood, glued into the block', screw: 'screwed home' }, drawn: {},
    grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], dims: { w: .062 * scale, d: .04 * scale, h: .095 * scale, drop: DROP * scale } };
  return api;
}

// for the film: the Group itself, named as its lines.json "shows"
export const stamp = ctx => build(ctx).group;

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [.22, .094, .36], look: [0, -.008, 0], fov: 28, set: { lie: 0 } }, { pos: [.40, .014, .04], look: [0, -.008, 0], fov: 26, set: { lie: 0 } },
    { pos: [-.18, .204, .26], look: [0, -.006, 0], fov: 28, set: { lie: 0 } }, { pos: [.07, .104, .56], look: [0, -.016, 0], fov: 26, set: { lie: 1 } }] });
}
