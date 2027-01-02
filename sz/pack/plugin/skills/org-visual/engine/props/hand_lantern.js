// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/hand_lantern.js: a worker's tin HAND LANTERN (railway crew, early 1900s): tin base and hood, a wire cage over a glass globe, a wire bail on top; glows warm
// (glowing globe + a camera-facing halo, no point light, so it is cheap to use many). A different lantern from props/lantern.js (brass hand lantern with a point light).
// Units: metres, Y up. Local frame: origin = top of the bail (where the hand holds it), the lantern hangs down along −Y; height .31 m.
//   const LN = lantern(ctx, { parent, halo = .9 }) → { group, set, dims }
//   LN.set({ p, fwd = [1, 0, 0], swing = 0, on = 1, show = true })   p = top of the bail (Vector3 | [x, y, z]); it hangs straight down and swings by `swing` (rad) about fwd;
//     on = brightness 0-1 (0 = unlit tin and glass); show = false hides it (and its halo).
//   dims: { H (.31), bail: [a, b] (grip segment along local X), globe (centre of the glass), base (−.306: bottom of the base, to stand it on a table: p.y = tableY + .306) }
// Light: any state; the glow reads best in dusk and night states. Example: const LN = lantern(ctx); LN.set({ p: [0, 1.1, 0], on: 1 });
// Deterministic, no Math.random or Date.
import * as M from '../kit/mat.js';
import { additive } from '../kit/light.js';
const { THREE, G } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A3 = a => a && a.isVector3 ? a.clone() : V(...(a || [0, 0, 0])), TAU = Math.PI * 2;
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
const tube = (pts, r, seg = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .5), Math.max(12, pts.length * 8), r, seg, false);
const basis = (fwd, up) => { const y = A3(up).normalize(), x0 = A3(fwd), x = x0.addScaledVector(y, -x0.dot(y)); if (x.lengthSq() < 1e-8) x.set(1, 0, 0); x.normalize(); const z = V().crossVectors(x, y); return new THREE.Matrix4().makeBasis(x, y, z); };

// bail = top of the handle along local X (= fwd)
export const lanternDims = { H: .31, bail: [[-.025, 0, 0], [.025, 0, 0]], globe: [0, -.185, 0], base: -.306 };
function halo(ctx, size) {
  const U = { uC: { value: V(0, -999, 0) }, uK: { value: 0 }, uS: { value: size }, uCol: { value: new THREE.Color(1, .72, .38) } };
  const mat = additive(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uC; uniform float uS; varying vec2 vUv; void main(){ vec3 tc = normalize(cameraPosition - uC); vec4 mv = viewMatrix * vec4(uC + tc * .12, 1.); mv.xy += position.xy * uS; gl_Position = projectionMatrix * mv; vUv = position.xy * 2.; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uK; varying vec2 vUv; void main(){ float r2 = dot(vUv, vUv); if (r2 > 1.) discard; float a = (exp(-r2 * 6.) * .45 + exp(-r2 * 40.) * .9) * smoothstep(1., .5, r2); gl_FragColor = vec4(uCol * a * uK, 1.); }` }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.frustumCulled = false; m.renderOrder = 9; ctx.scene.add(m);
  return { mesh: m, set(p, k) { U.uC.value.copy(p); U.uK.value = k; m.visible = k > 1e-3; } };
}
export function lantern(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'hand_lantern'; (o.parent || ctx.scene).add(group);
  const tin = new THREE.MeshStandardMaterial({ color: '#5b5f66', metalness: .8, roughness: .42, envMapIntensity: 1.1 }), brass = M.brass(.3), wire = M.iron(.5);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }), body = new THREE.Group(); group.add(body);
  // bail (its top = the origin)
  body.add(mesh(new THREE.TorusGeometry(.07, .0035, 6, 28, Math.PI).translate(0, -.07, 0), wire));
  body.add(mesh(G.merge([new THREE.CylinderGeometry(.028, .058, .042, 20).translate(0, -.098, 0), new THREE.CylinderGeometry(.017, .02, .03, 12).translate(0, -.072, 0),
    new THREE.CylinderGeometry(.062, .064, .048, 20).translate(0, -.282, 0), new THREE.CylinderGeometry(.059, .059, .012, 20).translate(0, -.122, 0)]), tin));
  body.add(mesh(G.merge([new THREE.TorusGeometry(.063, .005, 6, 24).rotateX(Math.PI / 2).translate(0, -.258, 0), new THREE.TorusGeometry(.059, .004, 6, 24).rotateX(Math.PI / 2).translate(0, -.119, 0)]), brass));
  const gw = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4, c = Math.cos(a), s = Math.sin(a); gw.push(tube([[.059 * c, -.125, .059 * s], [.072 * c, -.185, .072 * s], [.064 * c, -.255, .064 * s]], .0028, 5)); }
  body.add(mesh(G.merge(gw), wire));
  const glass = new THREE.Mesh(G.lathe([[.046, -.126], [.058, -.15], [.063, -.185], [.058, -.222], [.048, -.252]], 24), glow); body.add(glass);
  const h = halo(ctx, o.halo ?? .9), Mb = new THREE.Matrix4(), q = new THREE.Quaternion();
  function set({ p = [0, 0, 0], fwd = [1, 0, 0], swing = 0, on = 1, show = true } = {}) {
    group.visible = show; if (!show) { h.set(V(), 0); return; }
    const f = A3(fwd); f.y = 0; if (f.lengthSq() < 1e-8) f.set(1, 0, 0); f.normalize();
    Mb.copy(basis(f, [0, 1, 0])).setPosition(A3(p)); Mb.decompose(group.position, group.quaternion, group.scale); q.setFromAxisAngle(V(1, 0, 0), swing); group.quaternion.multiply(q); group.updateMatrixWorld(true);
    const k = Math.max(0, on); glow.color.setRGB(.55 + 3.6 * k, .45 + 2.5 * k, .3 + 1.1 * k); h.set(V(...lanternDims.globe).applyMatrix4(group.matrixWorld), 1.4 * k);
  }
  set({});
  return { group, set, dims: lanternDims };
}
export const build = lantern;
