// The judge's fixture scenes (1f5): tiny scenes drawn for tests/test_judge_rules.py, one mistake each or none. Nothing here is a film or a library model.
// scene(name) -> { root, eye, look, solid } ; solid = the thing whose triangles go into meshes.json for the hole check.
import * as THREE from 'three';
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
const wood = mat(0xb9824e), dark = mat(0x7a4f2c), red = mat(0xb8402f), iron = mat(0x3c4650, { metalness: .5, roughness: .45 }), cream = mat(0xf3ead8), blue = mat(0x3f6f8f), white = mat(0xf7f4ee), skin = mat(0xf2ede4), yellow = mat(0xe9b949);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const box = (g, m, w, h, d, x, y, z, ...r) => put(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, ...r);
const tube = (g, m, pts, r) => put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 12), m);
const group = (g, x = 0, y = 0, z = 0, ry = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };

function battens(g, w, h, d, m = dark) {      // the frame of a crate, on its twelve edges
  const t = .07; for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, m, t, h, t, x * w / 2, h / 2, z * d / 2);
  for (const y of [0, 1]) { for (const z of [-1, 1]) box(g, m, w + t, t, t, 0, y * h, z * d / 2); for (const x of [-1, 1]) box(g, m, t, t, d + t, x * w / 2, y * h, 0); }
}
function crate(g, w = 1.1, h = .9, d = .9) { const body = box(g, wood, w, h, d, 0, h / 2, 0); battens(g, w, h, d); return body; }
function barrel(g, m, r, h) { const p = [[0, 0], [.8, 0], [.93, .2], [1, .5], [.93, .8], [.8, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r + 1e-6, b * h)); const o = put(g, new THREE.LatheGeometry(p, 36), m);
  for (const y of [.18, .82]) put(g, new THREE.TorusGeometry(r * .95, r * .045, 8, 40), iron, 0, y * h, 0, Math.PI / 2); return o; }
function tank(g) {      // a black plastic water tank: ribbed drum, sloping shoulder, screw lid
  const m = mat(0x23282c, { roughness: .5 }); put(g, new THREE.CylinderGeometry(.47, .47, 1.05, 44), m, 0, .645, 0); for (let i = 0; i < 6; i++) put(g, new THREE.TorusGeometry(.47, .025, 8, 48), m, 0, .22 + i * .17, 0, Math.PI / 2);
  put(g, new THREE.CylinderGeometry(.2, .47, .2, 44), m, 0, 1.27, 0); put(g, new THREE.CylinderGeometry(.2, .2, .08, 32), m, 0, 1.41, 0); }
function cupboard(g, { side = true, top = true, door = true } = {}) {       // walls with thickness, two shelves with things on them
  const w = 1, h = 1.7, d = .55, t = .06, add = (...a) => box(g, blue, ...a);
  add(w, h, t, 0, h / 2, -d / 2); add(t, h, d, -w / 2, h / 2, 0); if (side) add(t, h, d, w / 2, h / 2, 0); if (top) add(w + t, t, d + t, 0, h, 0); add(w + t, t, d + t, 0, t / 2, 0);
  for (const y of [.58, 1.12]) add(w - t, t * .7, d - .06, 0, y, .01);
  if (door) { const leaf = group(g, -w / 2, 0, d / 2 + .03, -1.9); box(leaf, blue, w, h - .1, .05, w / 2, h / 2, 0); box(leaf, cream, w * .7, h * .7, .02, w / 2, h / 2, .03); put(leaf, new THREE.SphereGeometry(.035, 16, 12), yellow, w * .9, h / 2, .06); }
  for (const [x, y, m, r] of [[-.25, .06, red, .11], [.05, .06, cream, .09], [.28, .06, yellow, .1], [-.2, .6, cream, .1], [.15, .6, red, .12], [-.1, 1.14, yellow, .09], [.22, 1.14, cream, .11]]) put(g, new THREE.CylinderGeometry(r, r, .28, 24), m, x, y + .15, 0);
}
function lamp(g, x, y, z) {                   // a hand lantern hanging from the middle of its bail; (x, y, z) = that middle
  const l = group(g, x, y, z); tube(l, iron, [V(-.17, -.3, 0), V(-.16, -.1, 0), V(0, 0, 0), V(.16, -.1, 0), V(.17, -.3, 0)], .016);
  put(l, new THREE.CylinderGeometry(.1, .19, .1, 32), red, 0, -.29, 0); put(l, new THREE.CylinderGeometry(.13, .13, .26, 32), mat(0xffd98a, { emissive: 0xffa53a, emissiveIntensity: .7 }), 0, -.46, 0);
  for (const a of [0, 1, 2, 3]) put(l, new THREE.CylinderGeometry(.012, .012, .28, 8), iron, .155 * Math.cos(a * Math.PI / 2 + .78), -.46, .155 * Math.sin(a * Math.PI / 2 + .78)); put(l, new THREE.CylinderGeometry(.2, .2, .08, 32), red, 0, -.62, 0); return l; }
function fist(g, p, from, axis = V(1, 0, 0)) {   // a mitten hand closed round a bar that runs along axis through p; the arm comes from `from`
  const h = new THREE.Group(); h.position.copy(p); h.quaternion.setFromUnitVectors(V(1, 0, 0), axis.clone().normalize()); g.add(h);
  put(h, new THREE.SphereGeometry(.085, 24, 18), white, 0, .035, -.02).scale.set(1, .95, .95);
  for (let i = 0; i < 4; i++) put(h, new THREE.TorusGeometry(.045, .021, 10, 20, 4.6), white, -.058 + i * .039, 0, .012, 0, Math.PI / 2, 0);
  put(h, new THREE.CapsuleGeometry(.021, .06, 6, 12), white, .03, .035, .06, 0, 0, 1.1);
  arm(g, from, p.clone().add(V(0, .05, -.02))); }
function arm(g, a, b, bend = V(0, -.08, .05)) { const m = a.clone().add(b).multiplyScalar(.5).add(bend); tube(g, blue, [a, m, b], .055); const d = b.clone().sub(m).normalize(), c = put(g, new THREE.CylinderGeometry(.075, .075, .07, 20), red); c.position.copy(b.clone().addScaledVector(d, -.07)); c.quaternion.setFromUnitVectors(V(0, 1, 0), d); }
function palm(g, p, side) { const o = put(g, new THREE.SphereGeometry(.1, 24, 18), white, p.x, p.y, p.z); o.scale.set(.42, 1, .9); for (let i = 0; i < 4; i++) put(g, new THREE.CapsuleGeometry(.022, .1, 6, 12), white, p.x - side * .005, p.y + .03 - i * .045, p.z + .1, Math.PI / 2, 0, 0); }
function person(g) {                          // round white head, coat, thick simple limbs; the shoulders are at (+-.27, 1.27)
  put(g, new THREE.SphereGeometry(.29, 40, 30), skin, 0, 1.72, 0); for (const x of [-.1, .1]) put(g, new THREE.SphereGeometry(.03, 16, 12), iron, x, 1.74, .275);
  put(g, new THREE.CylinderGeometry(.3, .33, .12, 36), red, 0, 1.94, -.02); put(g, new THREE.CapsuleGeometry(.25, .42, 12, 32), blue, 0, 1.06, 0);
  for (const y of [1.28, 1.12, .96]) put(g, new THREE.SphereGeometry(.025, 12, 10), yellow, 0, y, .25);
  for (const x of [-.12, .12]) { put(g, new THREE.CapsuleGeometry(.075, .5, 8, 20), iron, x, .42, 0); put(g, new THREE.SphereGeometry(.12, 20, 14), dark, x, .08, .05).scale.set(.9, .6, 1.4); } }
const SR = V(.27, 1.27, .02), SL = V(-.27, 1.27, .02);
const idle = (g, s) => { const p = V(s * .43, .78, .05); arm(g, s > 0 ? SR : SL, p, V(s * .07, 0, 0)); put(g, new THREE.SphereGeometry(.085, 24, 18), white, p.x, p.y - .05, p.z); };
const HAND = { eye: V(1.15, 1.35, 2.35), look: V(.28, 1.02, .1) };
const GAP = { eye: V(1.7, 1.5, 2.5), look: V(0, .5, 0) };

export const SCENES = {
  gap_ok_crate: g => { const s = group(g); crate(s); return { ...GAP, solid: s }; },
  gap_ok_cupboard: g => { const s = group(g); cupboard(s); return { eye: V(.9, 1.5, 3.6), look: V(-.15, .85, 0), solid: s }; },
  gap_ok_wheel: g => { const s = group(g, 0, .75, 0, .45); put(s, new THREE.TorusGeometry(.66, .06, 14, 60), dark); put(s, new THREE.CylinderGeometry(.13, .13, .26, 28), wood, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; put(s, new THREE.CylinderGeometry(.03, .03, .54, 12), wood, .39 * Math.sin(a), .39 * Math.cos(a), 0, 0, 0, -a); } return { eye: V(1, 1.2, 2.9), look: V(0, .7, 0), solid: s }; },
  gap_bad_hole: g => { const s = group(g), w = 1.1, h = .9, d = .9, sh = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(p => new THREE.Vector2(...p)));      // the front has a jagged hole, the crate behind it is hollow
    sh.holes.push(new THREE.Path([[-.3, .32], [-.17, .2], [-.05, .3], [.12, .16], [.2, .36], [.33, .42], [.18, .55], [.22, .7], [.02, .62], [-.12, .72], [-.16, .52], [-.34, .5]].map(p => new THREE.Vector2(...p))));
    const front = new THREE.ShapeGeometry(sh); front.translate(0, 0, d / 2); const b = new THREE.BoxGeometry(w, h, d); b.translate(0, h / 2, 0); const idx = [...b.index.array]; idx.splice(24, 6); b.setIndex(idx);
    const all = join([b, front]); put(s, all, wood); battens(s, w, h, d); return { ...GAP, solid: s }; },
  gap_bad_missing: g => { const s = group(g), b = new THREE.BoxGeometry(1.1, .9, .9); b.translate(0, .45, 0); const idx = [...b.index.array]; idx.splice(24, 6); idx.splice(12, 6); b.setIndex(idx); put(s, b, wood); battens(s, 1.1, .9, .9); return { ...GAP, solid: s }; },      // front and lid are not there
  gap_bad_clip: g => { const s = group(g, -.2); crate(s); const b = group(s, .3, .45, .2); b.rotation.set(1.05, 0, -.35); barrel(b, red, .27, .8); return { eye: V(2, 1.7, 2.9), look: V(.1, .5, .2), solid: s }; },      // a barrel comes out at a slant through the shut front and its edge
  hand_ok_lamp: g => { person(g); idle(g, -1); const p = V(.5, 1.02, .38); lamp(g, p.x, p.y, p.z); fist(g, p, SR); return HAND; },
  hand_ok_box: g => { person(g); box(g, wood, .46, .34, .34, 0, 1.0, .47); for (const s of [-1, 1]) { arm(g, s > 0 ? SR : SL, V(s * .3, 1.0, .38), V(s * .12, -.06, 0)); palm(g, V(s * .265, 1.0, .46), s); } return { eye: V(.7, 1.5, 2.5), look: V(0, 1.05, .2) }; },
  hand_bad_gap: g => { person(g); idle(g, -1); const p = V(.5, 1.12, .38); lamp(g, p.x, p.y - .2, p.z); fist(g, p, SR); return HAND; },
  hand_bad_inside: g => { person(g); idle(g, -1); const p = V(.5, .98, .38); box(g, wood, .42, .36, .36, .56, .9, .42); fist(g, V(.5, .93, .6), SR); return HAND; },      // half the fist is sunk into the front of the box, the arm runs through its lid
  hand_bad_odd: g => { person(g); idle(g, -1); const p = V(.5, 1.02, .38), k = group(g, p.x, p.y, p.z); box(k, mat(0xdfe5ea, { metalness: .75, roughness: .25 }), .6, .1, .014, .02, 0, 0); put(k, new THREE.ConeGeometry(.05, .12, 4), mat(0xdfe5ea, { metalness: .75, roughness: .25 }), -.34, 0, 0, 0, 0, Math.PI / 2).scale.z = .15;
    put(k, new THREE.CapsuleGeometry(.035, .22, 8, 16), dark, .46, 0, 0, 0, 0, Math.PI / 2); fist(g, p.clone().add(V(-.12, 0, 0)), SR); return HAND; },      // a big knife held by its blade, the handle free
  hand_bad_hidden: g => { person(g); idle(g, -1); idle(g, 1); lamp(g, .62, 1.18, .42); return HAND; },
  place_roof: g => { box(g, mat(0xc9b79c), 6, .1, 5, 0, .05, 0); box(g, mat(0xb59f80), 6, .5, .15, 0, .3, -1.6); for (const [x, z] of [[-1.25, -.7], [1.05, .25]]) { const t = group(g, x, .1, z); box(t, mat(0xb59f80), 1.1, .12, 1.1, 0, .06, 0); tank(t); }
    for (let i = 0; i < 9; i++) box(g, mat([0xd9a27a, 0xc98f86, 0xb7a9a0][i % 3]), .9, 1 + (i * 7 % 5) * .35, .8, -4 + i, .3, -4.2); const m = group(g, .1, .1, .35); person(m); idle(m, -1); const p = V(.43, 1.02, .02); arm(m, SR, p); palm(m, p, 1); return { eye: V(.3, 1.9, 4.6), look: V(0, 1.05, -.2) }; },      // his hand rests on the tank
  place_kitchen: g => { box(g, mat(0xe8dcc0), 6, 4, .1, 0, 2, -1.4); box(g, mat(0x9db7a5), 3.4, .85, .6, .2, .42, -1); box(g, cream, 3.5, .06, .66, .2, .88, -1); box(g, iron, .7, .8, .05, .9, .42, -.68); for (const [x, m] of [[-.8, red], [-.4, yellow], [1, iron]]) put(g, new THREE.CylinderGeometry(.13, .12, .24, 28), m, x, 1.03, -1);
    box(g, dark, 2.4, .06, .3, 0, 1.95, -1.25); for (let i = 0; i < 6; i++) put(g, new THREE.CylinderGeometry(.09, .09, .24, 24), [red, cream, yellow][i % 3], -1 + i * .4, 2.1, -1.25); const m = group(g, -.1, 0, .3, .2); person(m); idle(m, -1); idle(m, 1); return { eye: V(.6, 1.9, 4.2), look: V(0, 1.1, -.4) }; },
};
function join(list) { const pos = [], nor = []; for (const q of list) { const n = q.toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o; }

export function draw(name, w, h) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const s = new THREE.Scene(); s.background = new THREE.Color(0x9cc7de); s.add(new THREE.HemisphereLight(0xdcefff, 0xa98d68, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d2, 3); sun.position.set(3, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); for (const [k, v] of Object.entries({ left: -4, right: 4, top: 4, bottom: -4 })) sun.shadow.camera[k] = v; s.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat(0xc7d3a4)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);
  const g = new THREE.Group(); s.add(g); const { eye, look, solid } = SCENES[name](g); const c = new THREE.PerspectiveCamera(38, w / h, .1, 60); c.position.copy(eye); c.lookAt(look); s.updateMatrixWorld(true); r.render(s, c);
  const parts = []; if (solid) solid.traverse(m => { if (!m.isMesh) return; const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = q.attributes.position, out = [], v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); out.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); } parts.push(out); });
  const jpg = r.domElement.toDataURL('image/jpeg', .86); r.dispose(); return { jpg, parts };
}
