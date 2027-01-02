// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/train_order.js: a 1905 TRAIN ORDER: thin cream "flimsy" paper folded in half along its long side (two halves in a V), a printed header (red-brown rules and bars)
// and lines of handwriting in blue-black ink without readable letters, on the inside and the outside. Folded size .24 × .1 m (a little larger than a real one, so it reads in a wide shot).
// Units: metres. Local frame: origin = the GRIP (middle of the bottom edge of the folded sheet, where the palm holds it), +Y = along the paper to the top edge, +Z = the face (toward the reader / camera).
//   const O = build(ctx, { parent }) → { group, set, dims }
//   O.set({ p, dir, face, open = 0, on = true })   p = grip point (Vector3 | [x, y, z]); dir = along the paper (from the grip up); face = normal of the face;
//     open 0 = folded (the V open about 25°), 1 = unfolded flat sheet (2 × the width). Lying on a table: face = [0, 1, 0], p.y = table + .001.
//   dims: { L: .24, W: .1 }
// Light: any state. Demo: ?m=props/train_order (on the station desk of props/coffee_pot.js: folded, opening, unfolded close, reverse).
// Example: const O = build(ctx); O.set({ p: hand, dir: [0, 1, 0], face: toCamera, open: .3 });
// Deterministic (seeded), no Math.random or Date.
import * as M from '../kit/mat.js';
const { THREE } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A3 = a => a && a.isVector3 ? a.clone() : V(...(a || [0, 0, 0]));
export const dims = { L: .24, W: .1 };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// one half of the sheet on a 128 × 300 canvas (header at the top, handwriting lines, a signature); seed changes the handwriting
function sheetTex(seed) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 300; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 128, 300); gr.addColorStop(0, '#f6eed2'); gr.addColorStop(1, '#eadcb2'); g.fillStyle = gr; g.fillRect(0, 0, 128, 300);
  g.strokeStyle = 'rgba(150,62,40,.85)'; g.lineWidth = 3; g.strokeRect(7, 7, 114, 286); g.lineWidth = 1.2; g.strokeRect(12, 12, 104, 276);
  g.fillStyle = 'rgba(150,62,40,.8)'; g.fillRect(22, 22, 84, 7); g.fillRect(34, 34, 60, 4);
  for (let i = 0; i < 9; i++) { const y = 56 + i * 24; g.strokeStyle = 'rgba(150,62,40,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(16, y + 6); g.lineTo(112, y + 6); g.stroke();
    if (i === 8 && seed % 2) continue; g.strokeStyle = 'rgba(34,44,84,.82)'; g.lineWidth = 2; g.beginPath(); const x1 = 26 + 80 * (.55 + .45 * hash(seed * 7 + i));
    for (let x = 20; x < x1; x += 2) { const y2 = y + 1 + 3.2 * Math.sin(x * .55 + i * 2.1 + seed) * (.6 + .4 * hash(Math.floor(x / 9) + i * 13 + seed)) - (hash(Math.floor(x / 7) * 3.1 + i + seed) > .82 ? 4 : 0); x === 20 ? g.moveTo(x, y2) : g.lineTo(x, y2); } g.stroke(); }
  g.strokeStyle = 'rgba(34,44,84,.9)'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 30; i++) { const x = 60 + i * 1.6, y = 274 - 6 * Math.sin(i * .7) - i * .2; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function build(ctx, o = {}) {
  const { L, W } = dims, group = new THREE.Group(); group.name = 'train_order'; (o.parent || ctx.scene).add(group);
  const mk = seed => new THREE.MeshStandardMaterial({ map: sheetTex(seed), side: THREE.DoubleSide, roughness: .86, metalness: 0, envMapIntensity: .8 });
  const inner = new THREE.Group(); group.add(inner);
  const pa = new THREE.PlaneGeometry(W, L, 1, 4); pa.translate(W / 2, L / 2, 0);
  const pb = new THREE.PlaneGeometry(W, L, 1, 4); pb.translate(-W / 2, L / 2, 0);
  const A = new THREE.Mesh(pa, mk(3)), hinge = new THREE.Group(), B = new THREE.Mesh(pb, mk(4)); hinge.add(B); inner.add(A, hinge);
  for (const m of [A, B]) { m.castShadow = true; m.receiveShadow = true; }
  const Mb = new THREE.Matrix4();
  function set({ p = [0, 0, 0], dir = [0, 1, 0], face = [0, 0, 1], open = 0, on = true } = {}) {
    group.visible = on; if (!on) return;
    const y = A3(dir).normalize(), z0 = A3(face), z = z0.addScaledVector(y, -z0.dot(y)); if (z.lengthSq() < 1e-8) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize();
    const x = V().crossVectors(y, z).normalize(); Mb.makeBasis(x, y, z).setPosition(A3(p)); Mb.decompose(group.position, group.quaternion, group.scale);
    // folded: the grip sits in the middle of the visible half
    const u = Math.min(1, Math.max(0, open)); hinge.rotation.y = (Math.PI - .44) * (1 - u); inner.position.x = -W / 2 * (1 - u);
    group.updateMatrixWorld(true);
  }
  set({});
  return { group, set, dims };
}

// demo on the station desk (props/coffee_pot.js deskScene). Views: 0 the whole desk, the order folded on it · 1 opening (open .45) close · 2 unfolded flat, header and handwriting close
//   · 3 half open (open .7) from behind the desk (reverse)
export async function demo(ctx) {
  const D = await (await import('./coffee_pot.js')).deskScene(ctx, { order: false }), O = build(ctx), y = D.top + .001, a = .35;
  const base = { p: [-.5, y, .3], dir: [Math.sin(a), 0, -Math.cos(a)], face: [0, 1, 0] };
  const VIEWS = [{ pos: D.cams.wide.slice(0, 3), look: D.cams.wide.slice(3, 6), fov: D.cams.wide[6], st: { ...base, open: 0 } },
    { pos: [-.62, 1.04, .62], look: [-.46, D.top, .24], fov: 30, st: { ...base, open: .45 } },
    { pos: [-.44, 1.13, .44], look: [-.44, D.top, .22], fov: 30, st: { ...base, open: 1 } },
    { pos: [-.12, 1.2, -.08], look: [-.47, D.top, .26], fov: 32, st: { ...base, open: .7 } }];
  return { dur: VIEWS.length, update(t) { const v = VIEWS[Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6)))]; O.set(v.st); ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(new THREE.Vector3(...v.look), { range: .2, max: 3 }); } };
}
