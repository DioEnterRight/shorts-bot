// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/hammer.js: the big hero sledgehammer (1.2) for actions with a tool (cast/acting.js → strike). Drawn at cartoon scale, about 1.4× a real sledge: a 1.0 m ash handle with a dark
//   grip wrap, a 0.30 m steel head (0.11 m square, bright bevelled faces) that reads at phone size against sky or ground. A real-size head (12 cm) disappears in a 9:16 frame.
// build(ctx, o) → { group, len, head, half, place(r), set({ end, dir, Xh }) }. o = { scale (1), handle ('#c9a26a'), wrap ('#3a2a20'), shadow (true) }.
//   Local frame: origin = the end of the handle, the handle runs along +Y, the head centre at y = head, the head axis along +X, the striking face on the −X side.
//   place(r) puts it where strike() says: r = the object strike(t, K, o) returned ({ end, dir, Xh }). Pass { head: H.head, half: H.half } to strike so the face lands on the contact point.
// Nothing is added to the scene by itself: ctx.scene.add(H.group). Demo: ?m=cast/strike_demo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as M from '../kit/mat.js';

export function build(ctx, o = {}) {
  const k = o.scale ?? 1, len = 1.0 * k, head = .93 * k, half = .15 * k, w = .11 * k, group = new THREE.Group(); group.name = 'hammer';
  const ash = M.matte(o.handle || '#c9a26a', .55), wrap = M.matte(o.wrap || '#3a2a20', .8), body = M.iron(.42), face = M.steel(.28);
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.shadow !== false; m.receiveShadow = true; group.add(m); return m; };
  add(new THREE.CylinderGeometry(.021 * k, .026 * k, len, 14), ash, 0, len / 2);                         // handle, thicker toward the end
  add(new THREE.CylinderGeometry(.03 * k, .03 * k, .26 * k, 14), wrap, 0, .15 * k);                      // grip wrap at the end
  add(new THREE.CylinderGeometry(.034 * k, .028 * k, .03 * k, 14), wrap, 0, .015 * k);                   // knob
  add(new RoundedBoxGeometry(2 * half - .05 * k, w, w, 3, .012 * k), body, 0, head);                       // head body
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(.05 * k, w * 1.08, w * 1.08, 3, .016 * k), face, s * (half - .025 * k), head);   // bright bevelled faces at both ends
  add(new THREE.CylinderGeometry(.036 * k, .03 * k, .06 * k, 12), body, 0, head - w / 2 - .02 * k);      // collar where the handle enters the head
  const basis = new THREE.Matrix4(), Z = new THREE.Vector3();
  const set = r => { Z.crossVectors(r.Xh, r.dir).normalize(); basis.makeBasis(r.Xh.clone().normalize(), r.dir.clone().normalize(), Z); group.quaternion.setFromRotationMatrix(basis); group.position.copy(r.end); };
  return { group, len, head, half, place: set, set };
}
