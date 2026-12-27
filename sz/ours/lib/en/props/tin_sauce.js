// props/tin_sauce.js (Cons & Coins, on the Segment Zero engine): an eight-ounce TIN OF TOMATO SAUCE as a grocer of the 1920s to 1960s stocked it, its own printed paper label (an invented brand). The tin's shape
// (rolled rims, lid and bottom) is the grocery's (shop_goods.js), brought to the small can's real size; only the label is ours. Facts: sz/ours/models/proof/tin_sauce/rounds.md.
// Units: metres, y = 0 underneath, the label's front to +Z. 6.8 cm across, 7.6 cm high (a "211 x 300" can). Sealed: nothing opens.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors, walk, grips, tick }
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { goods } from './shop_goods.js';
import { face } from './shop_goods_labels.js';

export const DIM = { R: .0329, H: .076 };   // the can's size is taken over its seams: the rolled rims stand 1 mm out
const PI = Math.PI, V = (...a) => new THREE.Vector3(...a);
const LABEL = ['BELL ORCHARD', 'TOMATO SAUCE', '#9c2a1a', '#2f5230', '#fbf0d0', '#2c1a12', 'tomato', 'oval'];

// the paper wrap: 214 x 70 mm, the front in the middle, the seam and the small print at the back
function wrap() {
  const W = 1536, H = 512, cv = Lt.canvas(W, H), c = cv.getContext('2d'), [, , bg, two, light, ink] = LABEL, R = Lt.rng(17);
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  face(c, W * .5 - W * .17, 0, W * .34, H, LABEL, { all: [0, W] });
  c.fillStyle = two; c.fillRect(0, 0, W, H * .06); c.fillRect(0, H * .94, W, H * .06);
  const panel = (x, lines) => { c.fillStyle = light; c.fillRect(x, H * .16, W * .19, H * .68); c.strokeStyle = two; c.lineWidth = 6; c.strokeRect(x + 8, H * .16 + 8, W * .19 - 16, H * .68 - 16); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach(([t, size, y]) => { c.font = `700 ${size}px Georgia, "Times New Roman", serif`; c.fillText(t, x + W * .095, H * y, W * .17); }); };
  panel(W * .045, [['NET WEIGHT', 30, .28], ['8 OZ.', 58, .40], ['RIPE TOMATOES,', 24, .56], ['SALT, ONION', 24, .64], ['AND SPICES', 24, .72]]);
  panel(W * .765, [['FOR MEATS,', 28, .28], ['RICE AND', 28, .37], ['MACARONI', 28, .46], ['Heat and pour.', 26, .61], ['BELL ORCHARD CO.', 22, .74]]);
  // the glued overlap at the seam and the wear of a tin that stood on a shelf
  c.fillStyle = 'rgba(70,40,20,.28)'; c.fillRect(0, 0, 5, H); c.fillRect(W - 14, 0, 14, H);
  for (let i = 0; i < 90; i++) { const x = R() * W, y = R() < .5 ? R() * H * .09 : H - R() * H * .09; c.fillStyle = `rgba(226,212,180,${.12 + R() * .3})`; c.beginPath(); c.ellipse(x, y, 2 + R() * 9, 1 + R() * 3, 0, 0, 2 * PI); c.fill(); }
  for (let i = 0; i < 28; i++) { c.fillStyle = `rgba(90,60,30,${.04 + R() * .08})`; c.beginPath(); c.arc(R() * W, R() * H, 4 + R() * 30, 0, 2 * PI); c.fill(); }
  const t = Lt.tex(cv); t.wrapS = THREE.RepeatWrapping; return t;
}

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const K = await goods(ctx), group = new THREE.Group(); group.name = 'tin of tomato sauce'; if (parent) parent.add(group);
  const tin = K.tin('tomatoes', [DIM.R, DIM.H]); tin.name = 'sauce tin'; group.add(tin);
  tin.children.forEach((m, i) => { const [kind, shape] = K.shapes.tin[i]; if (kind !== 'tinprint') { m.name = 'tin'; return; }
    // the same band of the same tin, its picture laid over it whole instead of one cell of the grocery's sheet
    const paper = K.mats.tinprint.clone(); paper.map = wrap(); paper.color.set('#ffffff'); paper.aged?.U.uAgMap.value.set(1, 1, 1);
    m.geometry = m.geometry.clone(); m.geometry.setAttribute('uv', shape.attributes.uv.clone()); m.material = paper; m.name = 'label'; });
  group.scale.setScalar(scale); group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group, true), size = box.getSize(V());
  const k = q => q * scale, key = (t, x, y, z, ly, f) => [t, k(x), k(y), k(z), 0, k(ly), 0, f];
  const walk = { for: .9, legs: [{ name: 'round it', keys: [key(0, -.24, .17, .32, .036, 32), key(2.5, 0, .13, .38, .038, 30), key(5, .26, .18, .28, .038, 32), key(7, .10, .36, .20, .045, 34)] }], at: {} };
  const api = { group, opens: [], sections: [], plain: 'one sealed tin: nothing on it opens', fixed: {}, drawn: { label: 'a printed paper label glued round the tin' }, walk,
    grips: [{ name: 'tin', part: 'sauce tin', kind: 'bar', at: V(k(DIM.R + .012), k(DIM.H * .55), 0), along: [0, 1, 0], palm: [-1, 0, 0], from: [0, 1, .35] }],
    dims: { W: size.x, H: size.y, D: size.z }, anchors: { middle: V(0, k(DIM.H / 2), 0), top: V(0, k(DIM.H), 0) }, set: () => api, tick: () => api };
  return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), S = await build(ctx, { parent: ctx.scene });
  return stage(ctx, S, { kind: 'counter', views: [{ pos: [-.16, .15, .35], look: [0, .036, 0], fov: 32 }, { pos: [.005, .09, .32], look: [0, .038, 0], fov: 30 }, { pos: [.29, .20, .19], look: [0, .040, 0], fov: 32 }, { pos: [-.11, .36, .17], look: [0, .045, 0], fov: 34 }] });
}
