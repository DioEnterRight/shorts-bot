// The judge's see-through pictures (1f5) with REAL Segment Zero props: the pack's engine crate (props/war_kit.js), oak barrel (props/cellar_dress.js) and bicycle, in the
// pack's own light. One fault is made on purpose in three of them. photograph.py copies this file into a scratch episode and takes one still per view.
import * as THREE from 'three';
import * as WAR from './war_kit.js';
import * as CELLAR from './cellar_dress.js';
import * as BIKE from './bicycle.js';
const L = 1.3, W = .9, H = .9, t = .022;                          // the crate's own measures (mkCrate)
const HOLE = [[-.30, .34], [-.17, .23], [-.05, .32], [.12, .18], [.20, .38], [.33, .44], [.18, .57], [.22, .72], [.02, .64], [-.12, .74], [-.16, .54], [-.34, .52]];
const planksOf = c => { let best = null, n = 0; c.traverse(m => { if (!m.isMesh || m.material.alphaTest > 0) return; const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()), v = s.x * s.y * s.z - (m.geometry.attributes.position.count > 2000 ? 1 : 0); if (v > n) { n = v; best = m; } }); return best; };
const uvs = g => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i); uv[2 * i + 1] = p.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
function shell(c, open) {                                         // the plank box becomes an empty skin: open = the faces that are left out (0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z)
  const old = planksOf(c), mat = old.material, g = new THREE.BoxGeometry(L - 2 * t, H - 2 * t, W - 2 * t), ix = [...g.index.array];
  for (const f of [...open].sort((a, b) => b - a)) ix.splice(f * 6, 6); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.position.y = H / 2; m.castShadow = m.receiveShadow = true; old.parent.add(m); old.visible = false; return mat; }
const noStencil = c => c.traverse(m => { if (m.isMesh && m.material.alphaTest > 0) m.visible = false; });

export async function demo(ctx) {
  await import('../world/states_war.js'); const { showcase } = await import('../world/showcase.js');
  const war = await WAR.build(ctx), root = new THREE.Group(), sets = {}, set = n => { const g = new THREE.Group(); g.name = n; root.add(g); return sets[n] = g; };
  const crate = g => { const c = war.make.crate(); g.add(c); return c; }, barrel = g => { const b = CELLAR.barrel(ctx).group; g.add(b); return b; };
  crate(set('gap_ok_crate'));
  { const g = set('gap_ok_open'), c = crate(g), old = planksOf(c), mat = old.material, w = .03; old.visible = false;      // the lid is off: real walls with thickness, an inside, the lid leaning beside it
    const wall = (x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(uvs(new THREE.BoxGeometry(sx, sy, sz)), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    for (const s of [-1, 1]) { wall(0, H / 2 - .02, s * (W / 2 - t - w / 2), L - 2 * t, H - .05, w); wall(s * (L / 2 - t - w / 2), H / 2 - .02, 0, w, H - .05, W - 2 * t); } wall(0, .05, 0, L - 2 * t, w, W - 2 * t);
    c.traverse(m => { if (m.isMesh && m !== old && !(m.material.alphaTest > 0)) { const p = m.geometry.attributes.position, ix = m.geometry.index, keep = [], n = ix ? ix.count : p.count, at = k => ix ? ix.getX(k) : k; for (let k = 0; k < n; k += 3) { const v = [0, 1, 2].map(j => at(k + j)), top = v.every(i => p.getY(i) > H - .1 && Math.abs(p.getX(i)) < L / 2 - .12 && Math.abs(p.getZ(i)) <= W / 2 + .01) && v.some(i => Math.abs(p.getX(i)) > .3 && Math.abs(p.getX(i)) < .5); if (!top) keep.push(...v); } m.geometry = m.geometry.clone(); m.geometry.setIndex(keep); } });
    const lid = new THREE.Group(), slab = new THREE.Mesh(uvs(new THREE.BoxGeometry(L, W, .03)), mat); slab.castShadow = slab.receiveShadow = true; lid.add(slab); for (const x of [-.42, .42]) { const b = new THREE.Mesh(uvs(new THREE.BoxGeometry(.09, W, .025)), mat); b.position.set(x, 0, .027); b.castShadow = true; lid.add(b); } lid.position.set(1.02, .43, .1); lid.rotation.set(0, Math.PI / 2, 0); lid.rotateX(-.32); g.add(lid); }
  { const g = set('gap_ok_wheel'), B = await BIKE.build(ctx, { parent: g }); B.set({ p: [0, 0, 0], yaw: -.35, lean: .03 }); if (B.group.parent !== g) g.add(B.group); }
  { const c = crate(set('gap_bad_hole')); noStencil(c); const mat = shell(c, [4]), sh = new THREE.Shape([[-L / 2 + t, t], [L / 2 - t, t], [L / 2 - t, H - t], [-L / 2 + t, H - t]].map(p => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path(HOLE.map(p => new THREE.Vector2(...p)))); const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat); f.position.z = W / 2 - t; f.castShadow = f.receiveShadow = true; c.add(f); }
  { const c = crate(set('gap_bad_missing')); noStencil(c); shell(c, [2, 4]); }
  { const g = set('gap_bad_clip'); crate(g); const b = barrel(g); b.position.set(.18, .34, .12); b.rotation.set(1.05, 0, -.3); }
  const names = Object.keys(sets);
  const show = n => names.forEach(k => { sets[k].visible = k === n; }), pose = { gap_ok_wheel: { pos: [2.6, 1.6, 5.2], look: [0, .48, 0], fov: 34 }, gap_ok_open: { pos: [2.0, 2.15, 3.3], look: [.25, .42, 0], fov: 34 } };
  const views = names.map(n => ({ ...(pose[n] || { pos: [1.75, 1.75, 2.95], look: [0, .43, 0], fov: 34 }), shadow: { cx: 0, cz: 0, half: 3, dist: 30, near: 5, far: 60 }, set: () => show(n) }));
  const sc = await showcase(ctx, root, { state: 'yard_spring', ground: '#9a8f78', groundY: 0, figure: false, strip: [], views, box: new THREE.Box3(new THREE.Vector3(-.8, 0, -.6), new THREE.Vector3(.8, 1, .6)) });
  return sc;
}
