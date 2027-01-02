// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/tiger_workshop.js: Tiger I heavy tank being built in a factory: hull and turret in light grey primer with red-brown primer hatches, bin and exhaust guards, bare machined
// steel on edges, bolts and pins, the swing arms on their pins but no road wheels and no tracks yet, the turret off the hull with a crane hook eye on its roof.
// For factory, assembly and workshop scenes; the finished tank in war paint is props/tiger.js (same dimensions and details).
// Units: metres. Local frame: front = +Z, origin on the ground under the middle of the hull (where a finished tank would stand; lift the hull onto stands yourself), Y up, left side = +X.
// Size: hull 6.32 m, 3.70 m over the track guards, roof 1.79 m; turret roof 2.60 m and cupola 2.90 m when seated; gun axis 2.17 m.
//   build(ctx, { steelEnv = true }) → { hull, turret, wheel(), wheels(n), anchors }
//     hull     : Group; 8 swing arms with bare pins per side, sprockets and idlers fitted, open turret ring with the dark interior below it
//     turret   : Group, origin in the middle of its bottom edge, front = +Z: mantlet, 88 mm gun with muzzle brake, cupola, bin, low basket below; seat it on anchors.ring or hang it from anchors.hook
//     wheel()  : Mesh of one road wheel (Ø 0.80, axis = local Y, origin in its centre; lying flat it rests on y = 0.054); wheels(n) = InstancedMesh of n of them (set the matrices yourself)
//     anchors  : ring (turret ring) and axles (16 pin ends: 0–7 left side front to back, 8–15 right) in the hull frame; muzzle, gunAxisY, hook (crane eye on the roof) in the turret frame
//     steelEnv : true = the bare steel reflects its own soft neutral environment (in a blue-sky scene the scene environment makes it bright blue); false = the scene environment
// Materials: matte primer without clearcoat, lit by its own neutral environment dome (so the shadows on the grey do not turn sky blue); its strength follows the scene's
// environmentIntensity every frame (onBeforeRender), so light states can blend. Light, cast and red-brown primer shades share it. Markings: a plain Balkenkreuz on each side.
// demo: ?m=props/tiger_workshop on the sheet stage (world/showcase.js) with the hull on 4 stands 0.15 m up and the turret hanging 0.55 m above it from a chain:
//   0–3 sheet angles (state hill) · 4–6 light strip (yard, grey, moon) · in yard_spring of world/states_war.js: 7 close front-right from eye height · 8 turret 1 m up, from the front left ·
//   9 six road wheels lying in a row
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

// ── dimensions (m) ──
const HW = 1.57, TW = .96, FW = 1.85;                    // half widths: superstructure, hull tub, over the track guards (3.70 m)
const ROOF = 1.79, PAN = 1.29;                           // hull roof, underside of the superstructure above the tracks
const RZ = .075, RING_R = .90;                           // centre and radius of the turret ring opening
const AXZ = [1.948, 1.430, .912, .394, -.124, -.642, -1.155, -1.673], AXY = .50, AXX = 1.30;   // swing-arm axle pivots: z of the 8 axles, height, x of the pin ends
const SPR = [1.40, .73, 2.63], IDL = [1.40, .595, -2.33];                                       // drive sprocket and idler [x, y, z]
const GY = .38, MUZ = 5.215;                             // gun axis height and end of the muzzle brake in the turret frame
const TR = 1.06, TFX = .80, TFZ = 1.10, TA = .2649, TYB = .09, TYT = .81, TYF = .70;            // turret: radius, front corner, tangent angle, heights (bottom, top, front)
const ENVK = 1.0;                                        // strength of the neutral environment light of the primer relative to the scene environment
const ENVT = [1.08, .97, .755];                         // colour of that dome: warmer, so the shadows on the cool grey stay neutral
const PRIM = [.458, .508, .608];                          // primer colour multiplier (linear), calibrated in spring sun to read #8f969d in the sun
const STEEL_EMAX = .8;                                   // cap of the bare steel's environment strength: its neutral dome is bright (horizon 1.25), overcast states (env 1.75) blew it white
const PAL = { primer: '#8f969d', wheel: '#7b828a' };    // grey primer in the sun, painted road wheels

// ── shape helpers ──
const tf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
// own triangle mesh (flat or given normals) with an empty uv, so it can be merged
const raw = (pos, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g; };
// flips the faces (vertex order and normals)
const flip = g0 => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { let t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; t = n[i + 3 + k]; n[i + 3 + k] = n[i + 6 + k]; n[i + 6 + k] = t; }
  for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; };
// lathe around Y from a profile [[r, y, smooth?], …]: a point without the third element is a sharp break; no doubled triangles; a0, al = sector
function lat(pts, seg = 40, a0 = 0, al = PI * 2) {
  const n = pts.length, bn = [], pos = [], nor = [];
  for (let j = 0; j < n - 1; j++) { const dx = pts[j + 1][0] - pts[j][0], dy = pts[j + 1][1] - pts[j][1], l = Math.hypot(dx, dy) || 1; bn.push([dy / l, -dx / l]); }
  const vn = (j, band) => { if (pts[j][2] && j > 0 && j < n - 1) { const a = bn[j - 1], b = bn[j], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; } return bn[band]; };
  for (let j = 0; j < n - 1; j++) { const r0 = Math.max(pts[j][0], 0), y0 = pts[j][1], r1 = Math.max(pts[j + 1][0], 0), y1 = pts[j + 1][1]; if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue; const n0 = vn(j, j), n1 = vn(j + 1, j);
    for (let i = 0; i < seg; i++) { const p0 = a0 + i / seg * al, p1 = a0 + (i + 1) / seg * al, s0 = Math.sin(p0), c0 = Math.cos(p0), s1 = Math.sin(p1), c1 = Math.cos(p1);
      if (r0 > 2e-3) { pos.push(r0 * s0, y0, r0 * c0, r0 * s1, y0, r0 * c1, r1 * s0, y1, r1 * c0); nor.push(n0[0] * s0, n0[1], n0[0] * c0, n0[0] * s1, n0[1], n0[0] * c1, n1[0] * s0, n1[1], n1[0] * c0); }
      if (r1 > 2e-3) { pos.push(r0 * s1, y0, r0 * c1, r1 * s1, y1, r1 * c1, r1 * s0, y1, r1 * c0); nor.push(n0[0] * s1, n0[1], n0[0] * c1, n1[0] * s1, n1[1], n1[0] * c1, n1[0] * s0, n1[1], n1[0] * c0); } } }
  return raw(pos, nor);
}
const sm = pts => pts.map(([r, y]) => [r, y, 1]);                                                             // whole profile smooth
const latZ = (pts, seg = 48) => lat(pts, seg).rotateX(PI / 2);                                                // axis = Z (profile [r, z])
// lathe sector with closed end faces (muzzle-brake bridges, exhaust guards)
const sector = (pts, a0, al, seg = 14) => { const cap = a => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y)))).rotateY(a - PI / 2); return G.merge([lat(pts, seg, a0, al), cap(a0), flip(cap(a0 + al))]); };
// rod between two points
const rod = (a, b, r, seg = 6) => { const A = a.isVector3 ? a.clone() : V(...a), B = b.isVector3 ? b.clone() : V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
// square beam between two points (width w in X, height h)
const bar = (a, b, w, h, r = .015) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = G.rbox(w, h, d.length() + h, r); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
// hex bolt at point p facing n
const bolt = (p, n, r = .014, h = .012) => { const g = new THREE.CylinderGeometry(r, r, h, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); return g.translate(p.x + n.x * h / 2, p.y + n.y * h / 2, p.z + n.z * h / 2); };
// thin plate: 4 corners counter-clockwise seen from the front face, thickness t inward; mir = mirrored side (reverses the order)
const sheet = (a, b, c, d, t = .008, mir = false) => { const P = (mir ? [a, d, c, b] : [a, b, c, d]).map(p => p.isVector3 ? p.clone() : V(...p)), n = P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0])).normalize().multiplyScalar(-t), Q = P.map(p => p.clone().add(n)), pos = [];
  for (const [p, q, r, s] of [[P[0], P[1], P[2], P[3]], [Q[3], Q[2], Q[1], Q[0]], [P[1], P[0], Q[0], Q[1]], [P[2], P[1], Q[1], Q[2]], [P[3], P[2], Q[2], Q[3]], [P[0], P[3], Q[3], Q[0]]]) for (const v of [p, q, r, p, r, s]) pos.push(v.x, v.y, v.z);
  return raw(pos); };
// prism from an outline in the ZY plane ([z, y]) across width w in X (centred on x = 0), bevelled edges (bev = 0 → none)
const prismX = (pts, w, bev = .012) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 8 }); g.rotateY(-PI / 2); return g.translate(w / 2 - bev, 0, 0); };
// vertical prism from a plan outline [x, z] from y0 to y1 (with holes)
const prismY = (pts, y0, y1, bev = .012, holes = []) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); for (const h of holes) s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 48 }); g.rotateX(-PI / 2); return g.translate(0, y0 + bev, 0); };
// toothed ring (axis Y)
const gear = (n, r0, r1, rh, th) => { const s = new THREE.Shape(), d = PI * 2 / n;
  for (let i = 0; i < n; i++) [[r0, -.30], [r1, -.13], [r1, .13], [r0, .30]].forEach(([r, k], j) => { const x = Math.cos((i + k) * d) * r, y = Math.sin((i + k) * d) * r; if (i || j) s.lineTo(x, y); else s.moveTo(x, y); });
  s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, rh, 0, PI * 2, true); s.holes.push(h);
  return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -th / 2).rotateX(PI / 2); };
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * PI * 2) * r, Math.sin(i / n * PI * 2) * r, i / n * PI * 2));
const mesh = (list, mat, uvm = false) => { const g = G.merge(list); if (uvm) G.boxUV(g); return G.mesh(g, mat); };
// ── small helpers ──
const rb = (w, h, d, r = .008) => G.rbox(w, h, d, r, 1);                                                      // light bevelled box (108 triangles)
const bx = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => tf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
const cy = (r, h, seg = 12, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => tf(new THREE.CylinderGeometry(r, r, h, seg), x, y, z, rx, ry, rz);
const cyX = (r, h, seg, x, y, z) => cy(r, h, seg, x, y, z, 0, 0, PI / 2);                                     // cylinder along X
const cyZ = (r, h, seg, x, y, z) => cy(r, h, seg, x, y, z, PI / 2);                                           // cylinder along Z
const torus = (R, r, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) => tf(new THREE.TorusGeometry(R, r, 6, seg), x, y, z, rx, ry, rz);
// vertex colours (the mesh of coloured small parts: wood, rubber, white, black, interior)
const col = (g0, hex) => { const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// a row of n bolts between points a and b; a ring of n bolts around point c in the plane normal to nrm
const boltRow = (a, b, n, nrm, r = .013, h = .011) => { const A = V(...a), B = V(...b); return Array.from({ length: n }, (_, i) => bolt(A.clone().lerp(B, n > 1 ? i / (n - 1) : .5), nrm, r, h)); };
const boltRing = (c, nrm, R, n, r = .013, h = .011, a0 = 0) => { const N = nrm.clone().normalize(), u = (Math.abs(N.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).cross(N).normalize(), v = N.clone().cross(u), C = V(...c);
  return Array.from({ length: n }, (_, i) => { const a = a0 + i / n * PI * 2; return bolt(C.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R), N, r, h); }); };
// puts a shape on a wall: local +Y → normal n, local X → down, local Z → along the wall
const aim = (g, p, n0) => { const n = n0.clone().normalize();
  if (Math.abs(n.y) < .95) { const x = V(0, -1, 0).addScaledVector(n, n.y).normalize(), z = x.clone().cross(n); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, n, z)); }
  else g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n));
  return g.translate(p.x, p.y, p.z); };

// ── materials ──
function mats(ctx) {
  return M.memo('tigerWorkshopMats', () => {
    const base = M.rgb(PAL.primer);
    // neutral light grey primer (matte, no clearcoat, so it does not mirror the blue sky): soft clouds, grain, varying roughness; UV in metres, 2 m tile
    const tx = M.bake(512, (u, v) => { const a = M.pn(u, v, 5, 2), b = M.pn(u, v, 90, 9), k = .93 + a * .12 + b * .02; return [base[0] * k, base[1] * k, base[2] * k, b, .62 + a * .16 + b * .05]; }, { strength: 1.0, rep: [.5, .5], rough: true });
    const prim = new THREE.MeshStandardMaterial({ map: tx.map, normalMap: tx.normalMap, roughnessMap: tx.roughnessMap, roughness: 1, metalness: 0, color: new THREE.Color(...PRIM) }); prim.normalScale.set(.18, .18); prim.name = 'tigerPrimer';
    // environment light of the primer: its own NEUTRAL dome instead of the blue sky of the scene (else the shadows on the grey turn saturated blue); strength from the scene environment (primSync)
    const eu = { uTop: { value: new THREE.Vector3(...ENVT) } }, es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: eu, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'precision highp float; uniform vec3 uTop; varying vec3 vD; void main(){ float y = normalize(vD).y; gl_FragColor = vec4(uTop * mix(vec3(.50, .47, .43), vec3(1.), smoothstep(-.25, .6, y)), 1.); }' })));
    const fam = [prim];                                                                                        // all primer shades share the same neutral environment
    prim.userData.envK = ENVK; prim.userData.setEnv = t => { if (t) eu.uTop.value.set(...t); const old = prim.envMap, tex = ctx.pmrem.fromScene(es, 0, .1, 100).texture; for (const m of fam) m.envMap = tex; if (old) old.dispose(); }; prim.userData.setEnv();
    // optional steel with its own less saturated environment (build { steelEnv: true }): M.steel(.16) mirrors the saturated blue sky of an outdoor scene
    const ss = new THREE.Scene(); ss.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'precision highp float; varying vec3 vD; void main(){ float y = normalize(vD).y; vec3 h = vec3(1.25, 1.22, 1.15); gl_FragColor = vec4(y > 0. ? mix(h, vec3(.62, .70, .85), smoothstep(0., .6, y)) : mix(h, vec3(.30, .27, .24), smoothstep(0., -.3, y)), 1.); }' })));
    const steelN = M.steel(.16).clone(); steelN.envMap = ctx.pmrem.fromScene(ss, 0, .1, 100).texture; steelN.name = 'tigerSteelN';
    const weld = new THREE.MeshStandardMaterial({ color: new THREE.Color('#62656a'), metalness: .5, roughness: .55, envMapIntensity: .6 });   // weld bead: darker steel
    // primer shades per plate: lighter (roofs), darker with a cast surface (castings, guards, running gear), red-brown anti-rust primer (hatches, bin, exhaust guards)
    const ct = M.bake(256, (u, v) => { const a = M.pn(u, v, 36, 4), b = M.pn(u, v, 5, 6), k = .95 + b * .05 + a * .05; return [base[0] * k, base[1] * k, base[2] * k, a, .70 + a * .14]; }, { strength: 1.6, rep: [2.5, 2.5], rough: true });
    const shade = (k, name, o) => { const m = prim.clone(); m.color.setRGB(PRIM[0] * k[0], PRIM[1] * k[1], PRIM[2] * k[2]); m.name = name; if (o) Object.assign(m, o); fam.push(m); return m; };
    const primL = shade([1.10, 1.10, 1.10], 'tigerPrimerL'), primD = shade([.87, .87, .88], 'tigerPrimerD', { map: ct.map, normalMap: ct.normalMap, roughnessMap: ct.roughnessMap }), red = shade([.92, .22, .11], 'tigerPrimerRed');
    primD.normalScale.set(.3, .3);
    const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, envMapIntensity: .3 }); flat.name = 'tigerFlat';
    return { prim, primL, primD, red, paints: fam, flat, weld, steelN, steel: M.steel(.16), dark: M.iron(.5), black: new THREE.MeshBasicMaterial({ color: 0x030304 }),
      wheel: M.paint(PAL.wheel, { rough: .5, coat: .3, coatRough: .35, deep: .7, env: 1.0 }), rubber: M.matte('#1a1a1c', .82) };
  });
}

// ── road wheel (axis Y, face +Y): [paint, rubber, steel]: pressed disc with a bead and 6 ribs, tyre with 2 grooves, a ring of 12 bolts, hub with 6 bolts and a cap ──
function wheelGeo() {
  return M.memo('tigerWorkshopWheel', () => {
    const disc = lat([[0, -.008], [.05, -.008], [.05, -.04], [.105, -.04], [.105, -.004], [.318, -.002], [.318, -.05], [.352, -.054], [.352, .054], [.334, .054], [.324, .046], [.320, .030],
      [.258, .030], [.250, .022], [.236, .010, 1], [.205, .008, 1], [.150, .030, 1], [.120, .042], [.114, .050], [.056, .050]], 48);
    const ribs = ring(6, .185, (x, z, a) => tf(rb(.095, .03, .024, .006), x, .022, z, 0, -a, 0));
    const tyre = lat([[.345, -.046], [.384, -.046], [.399, -.033, 1], [.399, -.022], [.392, -.0195], [.392, -.0125], [.399, -.010], [.399, .010], [.392, .0125], [.392, .0195], [.399, .022], [.399, .033, 1], [.384, .046], [.345, .046]], 48);
    const cap = lat([[.058, .05], [.058, .066], [.047, .076, 1], [0, .080]], 24);
    const hub = ring(6, .086, (x, z, a) => cy(.0115, .013, 6, x, .0565, z, 0, -a, 0)), rim = ring(12, .289, (x, z, a) => cy(.0105, .012, 6, x, .036, z, 0, -a, 0));
    return mergeGeometries([G.merge([disc, ...ribs]), tyre, G.merge([cap, ...hub, ...rim])], true);
  });
}

// drive sprocket (axis Y, face +Y) → { paint, steel }: drum with two flanges, spoked disc with 8 holes, hub; steel: 2 toothed rings, a ring of 20 bolts, 8 hub bolts
function sprocketGeo() {
  const paint = [lat([[.12, -.19], [.30, -.19], [.30, -.172], [.33, -.172], [.33, -.128], [.30, -.128], [.30, .118], [.33, .118], [.33, .160], [.316, .160], [.310, .150], [.310, .07], [.11, .07], [.11, .168], [.095, .186, 1], [.05, .198, 1], [0, .20]], 36)];
  const sh = new THREE.Shape(); sh.absarc(0, 0, .308, 0, PI * 2, false);
  for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2, h = new THREE.Path(), pt = (r, a) => [Math.cos(c + a) * r, Math.sin(c + a) * r];
    h.moveTo(...pt(.155, -.22)); for (const [r, a] of [[.27, -.30], [.283, -.15], [.287, 0], [.283, .15], [.27, .30], [.155, .22]]) h.lineTo(...pt(r, a)); h.closePath(); sh.holes.push(h); }
  const hh = new THREE.Path(); hh.absarc(0, 0, .105, 0, PI * 2, true); sh.holes.push(hh);
  paint.push(new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -.011).rotateX(PI / 2).translate(0, .138, 0));
  const steel = [gear(20, .365, .42, .30, .032).translate(0, -.15, 0), gear(20, .365, .42, .30, .032).translate(0, .14, 0),
    ...ring(20, .348, (x, z, a) => cy(.0105, .012, 6, x, .162, z, 0, -a, 0)), ...ring(8, .13, (x, z, a) => cy(.013, .014, 6, x, .16, z, 0, -a, 0))];
  return { paint: G.merge(paint), steel: G.merge(steel) };
}
// idler (axis Y, face +Y) → { paint, steel }: rim with a groove for the guide horns, pressed disc with 8 ribs, hub with 6 bolts
function idlerGeo() {
  const paint = [lat([[.07, -.13], [.30, -.13], [.30, -.098], [.288, -.092], [.288, .092], [.30, .098], [.30, .13], [.274, .13], [.262, .112], [.25, .06, 1], [.14, .035, 1], [.13, .04], [.13, .105], [.115, .12], [.062, .12], [.062, .134], [.048, .148, 1], [0, .152]], 36),
    ...ring(8, .195, (x, z, a) => tf(rb(.115, .05, .022, .006), x, .062, z, 0, -a, 0))];
  return { paint: G.merge(paint), steel: G.merge(ring(6, .09, (x, z, a) => cy(.012, .013, 6, x, .1265, z, 0, -a, 0))) };
}

// round two-chamber muzzle brake (axis Y = barrel axis): one lathe outline, side windows ±25° in both chambers
function brakeGeo() {
  const T = [[4.59, .079], [4.60, .090], [4.705, .090], [4.715, .084], [4.745, .084], [4.775, .093, 1], [4.80, .107, 1], [4.83, .125, 1], [4.86, .141, 1], [4.885, .151, 1], [4.90, .154, 1], [4.955, .154, 1], [4.968, .150, 1], [4.98, .135, 1],
    [4.99, .126, 1], [5.005, .122, 1], [5.17, .122, 1], [5.195, .118, 1], [5.208, .108, 1], [MUZ, .096]];
  const R = z => { for (let i = 1; i < T.length; i++) if (z <= T[i][0] + 1e-9) { const [z0, r0] = T[i - 1], [z1, r1] = T[i]; return r0 + (r1 - r0) * (z - z0) / (z1 - z0); } return T[T.length - 1][1]; };
  const out = (z0, z1) => [[R(z0), z0], ...T.filter(([z]) => z > z0 + 1e-6 && z < z1 - 1e-6).map(([z, r, s]) => [r, z, s]), [R(z1), z1]];
  const B = .052, W = .02, HA = 65 * PI / 180, g = [];
  g.push(lat([...out(4.59, 4.775), [B, 4.775], [B, 4.69]], 40));                                               // collar, neck, rear wall with the bore
  g.push(lat([[B, 4.915], ...out(4.915, 4.975), [B, 4.975], [B, 4.915]], 40));                                 // middle baffle = flange
  g.push(lat([[B, 5.13], ...out(5.13, MUZ), [.064, MUZ], [B, 5.203], [B, 5.13]], 40));                         // front face with the muzzle
  for (const [z0, z1] of [[4.775, 4.915], [4.975, 5.13]]) { const o = out(z0, z1), inn = o.slice().reverse().map(([r, z]) => [r - W, z, 1]); inn[0][2] = inn[inn.length - 1][2] = 0;
    for (const a of [0, PI]) g.push(sector([...o, ...inn, [o[0][0], o[0][1]]], a - HA, 2 * HA, 16)); }            // upper and lower bridge of each chamber
  return G.merge(g);
}

// ── HULL ──
// lists per material: P base, PL light (roofs), PD dark cast (castings, guards, running gear), R red-brown, S steel, Sb steel bolts (no shadow), Dk dark iron, Wd welds, F coloured small parts
function buildHull(mt) {
  const P = [], PL = [], PD = [], R = [], S = [], Sb = [], Dk = [], Wd = [], F = [], hull = new THREE.Group(); hull.name = 'tigerWorkshopHull';
  const UP = V(0, 1, 0), mix = (a, b, t) => a.clone().lerp(b, t), Fp = (hex, ...g) => { for (const x of g) F.push(col(x, hex)); };
  const WOOD = '#6f5a41', INK = '#141417', RUB = '#1b1b1d', INS = '#3b3d40';
  // tub: floor at 0.47, lower front at 65°, nose, glacis at 12°. Two side plates with the full outline + the middle with the shaft under the turret opening
  const TUB = [[-2.42, .47], [2.17, .47], [3.135, .93], [3.005, 1.215], [2.24, 1.375], [2.10, 1.34], [-2.70, 1.34], [-2.632, .66]];
  for (const s of [1, -1]) P.push(prismX(TUB, .06, .012).translate(s * (TW - .03), 0, 0));
  P.push(prismX([[-2.42, .47], [2.17, .47], [3.135, .93], [3.005, 1.215], [2.24, 1.375], [2.10, 1.34], [1.06, 1.34], [1.06, .64], [-.91, .64], [-.91, 1.34], [-2.70, 1.34], [-2.632, .66]], (TW - .06) * 2, 0));
  // superstructure: walls in the base primer, three roof plates on top (lighter shade) with seams: front, the plate with the turret opening, engine deck
  const RY = ROOF - .012, rect = (a, z1, z0) => [[-a, z1], [a, z1], [a, z0], [-a, z0]], hole = () => { const h = new THREE.Path(); h.absarc(0, -RZ, RING_R, 0, PI * 2, true); return h; };
  P.push(prismY(rect(HW, 2.17, -2.68), PAN, RY, .014, [hole()]));
  PL.push(prismY(rect(HW - .003, 2.086, 1.194), RY - .002, ROOF, .004), prismY(rect(HW - .003, 1.186, -1.196), RY - .002, ROOF, .004, [hole()]), prismY(rect(HW - .003, -1.204, -2.676), RY - .002, ROOF, .004));
  P.push(prismX([[-2.66, 1.80], [-2.755, 1.80], [-2.70, 1.285], [-2.66, 1.285]], 3.16, .01));                 // rear plate (6° overhang)
  // driver's front plate (9.5°) and nose plate: steel plates with ground edges, faces primed (a primer sheet with a 2.5 cm margin)
  const zf = y => 2.19 + (1.80 - y) * .1692, zr = y => -2.755 + (1.80 - y) * .1068;                             // face of the front and rear plate at height y
  const onF = (g, x, y, d = 0) => tf(g, x, y, zf(y) + d, -.167), onR = (g, x, y, d = 0) => tf(g, x, y, zr(y) - d, .1064), nF = V(0, .167, .986).normalize(), nR = V(0, .1062, -.9943).normalize();
  S.push(prismX([[2.09, 1.80], [2.19, 1.80], [2.278, 1.28], [2.09, 1.28]], 3.18, .008), prismX([[2.985, 1.22], [3.019, 1.222], [3.149, .928], [3.115, .92]], 1.95, .005));
  P.push(sheet([-1.565, 1.775, zf(1.775) + .0045], [-1.565, 1.30, zf(1.30) + .0045], [1.565, 1.30, zf(1.30) + .0045], [1.565, 1.775, zf(1.775) + .0045], .004),
    sheet([-.95, 1.2062, 3.0309], [-.95, .9474, 3.1453], [.95, .9474, 3.1453], [.95, 1.2062, 3.0309], .004),
    sheet([-1.565, 1.8045, 2.085], [-1.565, 1.8045, 2.172], [1.565, 1.8045, 2.172], [1.565, 1.8045, 2.085], .004));               // top face of the front plate (steel stays only on the edge, else it mirrors the sky)
  // welds on the plate joints
  for (const s of [1, -1]) Wd.push(rod([s * (HW + .002), RY, 2.09], [s * (HW + .002), RY, -2.66], .009), rod([s * HW, PAN + .01, -2.70], [s * HW, ROOF, -2.752], .011), rod([s * .90, 1.375, 2.24], [s * .90, 1.215, 3.005], .010), rod([s * .90, 1.215, 3.005], [s * .90, .935, 3.133], .010),
    rod([s * (TW + .003), PAN, 2.10], [s * (TW + .003), PAN, -2.66], .010), rod([s * (HW + .004), PAN + .012, 2.086], [s * (HW + .004), RY, 2.086], .010));
  Wd.push(rod([-HW, ROOF + .003, -2.662], [HW, ROOF + .003, -2.662], .011), rod([-.96, 1.374, 2.25], [.96, 1.374, 2.25], .011), rod([-.96, 1.217, 3.004], [.96, 1.217, 3.004], .010));
  // turret ring with bolts
  Dk.push(lat([[.905, 1.775], [.99, 1.775], [.99, 1.815], [.978, 1.823], [.918, 1.823], [.905, 1.815], [.905, 1.775]], 64).translate(0, 0, RZ));   // dark machined steel (polished it would mirror the sky from above)
  Sb.push(...ring(24, .948, (x, z) => cy(.013, .012, 6, x, 1.827, z + RZ)));
  // inside the hull under the opening: dark wall, floor, shaft tunnel, two boxes and two seats
  Fp(INS, flip(new THREE.CylinderGeometry(.893, .893, 1.13, 48, 1, true)).translate(0, 1.21, RZ), new THREE.CircleGeometry(.893, 48).rotateX(-PI / 2).translate(0, .645, RZ), tf(G.rbox(.22, .18, 1.5, .02), 0, .735, RZ));
  for (const s of [1, -1]) { Fp(INS, tf(G.rbox(.18, .50, .70, .02), s * .71, .895, RZ), cy(.04, .30, 10, s * .40, .795, RZ + .40));
    Fp('#5a4130', tf(G.rbox(.34, .07, .34, .025), s * .40, .975, RZ + .40), tf(G.rbox(.34, .36, .06, .025), s * .40, 1.17, RZ + .22)); }

  for (const s of [1, -1]) { const m = s < 0, SX = V(s, 0, 0), wx = s * (HW + .011);
    // interlocking plate joints on the superstructure corners: tenons of the front and rear plates in the side wall (polished steel, weld around)
    for (const [z, ys] of [[2.035, [1.59, 1.725]], [-2.60, [1.44, 1.66]]]) for (const y of ys) { S.push(bx(.008, .075, .10, s * (HW + .002), y, z));
      Wd.push(rod([s * (HW + .004), y + .04, z - .052], [s * (HW + .004), y + .04, z + .052], .006, 5), rod([s * (HW + .004), y - .04, z - .052], [s * (HW + .004), y - .04, z + .052], .006, 5), rod([s * (HW + .004), y - .04, z - Math.sign(z) * .052], [s * (HW + .004), y + .04, z - Math.sign(z) * .052], .006, 5)); }
    // side track guard: drops toward the rear (1.50 → 1.30) and hangs slanted outward; 4 pieces with seams, folded edge, pressed ribs; bolted strip on the wall
    const A = V(s * 1.575, 1.50, 2.262), B = V(s * FW, 1.29, 2.262), C = V(s * FW, 1.09, -2.70), D = V(s * 1.575, 1.30, -2.70), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize().multiplyScalar(s), o = n.clone().multiplyScalar(.004);
    for (let i = 0; i < 4; i++) { const t0 = i / 4 + .0016, t1 = (i + 1) / 4 - .0016, a = mix(A, D, t0), b = mix(B, C, t0), c = mix(B, C, t1), d = mix(A, D, t1);
      PD.push(sheet(a, b, c, d, .008, m), rod(b, c, .011, 6)); for (const t of [.3, .7]) PD.push(rod(mix(a, d, t).add(o), mix(b, c, t).add(o), .008, 5));
      for (const t of [.12, .5, .88]) Sb.push(bolt(mix(mix(a, d, t), mix(b, c, t), .9), n, .011, .009)); }
    P.push(bar([s * 1.577, 1.5095, 2.20], [s * 1.577, 1.3136, -2.66], .012, .05, .004));
    Sb.push(...boltRow([s * 1.583, 1.508, 2.16], [s * 1.583, 1.317, -2.58], 20, SX, .012, .01));
    // front mudguard with stiffeners, bolts and a bent front; rear mudguard with stiffeners
    PD.push(sheet([s * .965, 1.385, 2.262], [s * .965, 1.215, 3.13], [s * FW, 1.215, 3.13], [s * FW, 1.385, 2.262], .008, m), sheet([s * .965, 1.215, 3.13], [s * .965, 1.15, 3.14], [s * FW, 1.15, 3.14], [s * FW, 1.215, 3.13], .008, m));
    for (const x of [1.19, 1.41, 1.63]) PD.push(rod([s * x, 1.386, 2.29], [s * x, 1.218, 3.115], .010));
    PD.push(rod([s * .98, 1.345, 2.48], [s * 1.83, 1.345, 2.48], .009)); for (const x of [1.08, 1.30, 1.52, 1.74]) Sb.push(bolt(V(s * x, 1.372, 2.33), V(0, .981, .192)));
    PD.push(sheet([s * .965, 1.28, -2.70], [s * FW, 1.28, -2.70], [s * FW, 1.02, -3.10], [s * .965, 1.02, -3.10], .008, m)); for (const x of [1.19, 1.41, 1.63]) PD.push(rod([s * x, 1.277, -2.72], [s * x, 1.022, -3.09], .010));
    // swing arms with pins (no wheels): bearing flange with bolts, torsion-bar housing, trailing arm, hub, steel pin; torsion-bar cap, anchor of the neighbouring bar, bump stop with rubber; a shock absorber on the 1st and 8th arm
    AXZ.forEach((z, i) => { const pz = z + .30, py = AXY + .14;
      PD.push(cyX(.085, .14, 16, s * 1.0, py, pz), bar([s * 1.075, py, pz], [s * 1.075, AXY, z], .07, .11, .02), cyX(.075, .12, 16, s * 1.09, AXY, z), cyX(.125, .028, 20, s * .972, py, pz), cyX(.06, .03, 12, s * 1.122, py, pz), cyX(.05, .035, 12, s * .975, py + .19, pz + .13));
      S.push(cyX(.04, .36, 14, s * AXX, AXY, z), cyX(.085, .02, 18, s * 1.16, AXY, z), cyX(.03, .03, 6, s * 1.49, AXY, z), cyX(.052, .09, 14, s * 1.215, AXY, z));
      Sb.push(...boltRing([s * .986, py, pz], SX, .106, 8, .011, .01), bolt(V(s * 1.137, py, pz), SX, .022, .014), bolt(V(s * .9925, py + .19, pz + .13), SX, .018, .012));
      if (i === 0 || i === 7) { const T = V(s * 1.0, 1.17, z + .20), Bm = V(s * 1.0, AXY + .10, z + .05);
        Dk.push(rod(T, mix(T, Bm, .6), .034, 10), cyX(.03, .06, 10, s * 1.0, AXY + .10, z + .05)); S.push(rod(mix(T, Bm, .55), Bm, .017, 8)); PD.push(tf(rb(.08, .07, .08), s * .99, 1.17, z + .20)); }
      else { PD.push(tf(rb(.10, .06, .12), s * 1.01, AXY + .20, z + .02)); Fp(RUB, tf(rb(.08, .035, .09, .01), s * 1.02, AXY + .155, z + .02)); } });
    Sb.push(...boltRow([s * TW, 1.22, 2.0], [s * TW, 1.22, -2.5], 19, SX));
    // final-drive housing with a bolt ring, drive sprocket, idler
    PD.push(lat([[0, .93], [.30, .93], [.30, 1.10], [.24, 1.16], [.24, 1.20]], 28).rotateZ(-s * PI / 2).translate(0, SPR[1], SPR[2]), cyX(.325, .03, 28, s * 1.085, SPR[1], SPR[2]));
    Sb.push(...boltRing([s * 1.10, SPR[1], SPR[2]], SX, .313, 12, .012, .011));
    const sp = sprocketGeo(), id = idlerGeo(), rz = -s * PI / 2;
    PD.push(sp.paint.rotateZ(rz).translate(s * SPR[0], SPR[1], SPR[2]), id.paint.rotateZ(rz).translate(s * IDL[0], IDL[1], IDL[2]), rod([s * .94, IDL[1], IDL[2]], [s * 1.28, IDL[1], IDL[2]], .07, 14), cyX(.12, .03, 16, s * .972, IDL[1], IDL[2]));
    S.push(sp.steel.rotateZ(rz).translate(s * SPR[0], SPR[1], SPR[2])); Sb.push(id.steel.rotateZ(rz).translate(s * IDL[0], IDL[1], IDL[2]));
    // towing eyes front and rear: lug of the side plate, pin with heads, hanging shackle
    P.push(prismX([[2.80, .93], [3.06, .93], [3.17, .86], [3.19, .78], [3.15, .70], [3.04, .66], [2.70, .66]], .07, .01).translate(s * .90, 0, 0), prismX([[-2.58, .84], [-2.70, .84], [-2.80, .78], [-2.83, .70], [-2.79, .62], [-2.58, .58]], .07, .01).translate(s * .80, 0, 0));
    for (const [x, y, z, dz] of [[.90, .775, 3.105, 1], [.80, .70, -2.755, -1]]) { const X = s * x;
      S.push(cyX(.026, .18, 10, X, y, z), cyX(.04, .014, 10, X + .09, y, z), cyX(.04, .014, 10, X - .09, y, z));
      Dk.push(cyX(.032, .034, 10, X - .058, y, z), cyX(.032, .034, 10, X + .058, y, z), G.tube([[X - .058, y, z], [X - .058, y - .075, z + dz * .012], [X - .045, y - .125, z + dz * .02], [X, y - .15, z + dz * .024], [X + .045, y - .125, z + dz * .02], [X + .058, y - .075, z + dz * .012], [X + .058, y, z]], .017, 8)); }
    // tall exhaust silencer with clamps and a cap, sheet guard around its rear half (red-brown primer)
    Dk.push(lat([[0, .96], [.13, .96], [.14, .97], [.14, 1.64], [.13, 1.65], [.06, 1.67], [.06, 1.75], [.045, 1.75], [.045, 1.67]], 20).translate(s * .42, 0, -2.975), rod([s * .42, 1.04, -2.70], [s * .42, 1.04, -2.94], .06, 10), cy(.085, .012, 14, s * .42, 1.775, -2.975));
    for (const a of [0, 2.1, 4.2]) Dk.push(cy(.008, .03, 5, s * .42 + Math.cos(a) * .05, 1.76, -2.975 + Math.sin(a) * .05));
    for (const y of [1.12, 1.52]) S.push(lat([[.139, y - .015], [.147, y - .015], [.147, y + .015], [.139, y + .015]], 20).translate(s * .42, 0, -2.975));
    R.push(sector([[.179, 1.0], [.185, 1.0], [.185, 1.70], [.179, 1.70], [.179, 1.0]], PI - 1.75, 3.5, 18).translate(s * .42, 0, -2.975), tf(rb(.05, .03, .14), s * .42, 1.45, -2.775), tf(rb(.05, .03, .14), s * .42, 1.15, -2.775));
    for (const y of [1.08, 1.62]) for (const a of [PI - 1.2, PI, PI + 1.2]) Sb.push(bolt(V(s * .42 + Math.sin(a) * .185, y, -2.975 + Math.cos(a) * .185), V(Math.sin(a), 0, Math.cos(a)), .009, .008));
    // driver / radio operator hatch: bolted rim, lid (red-brown) on a hinge with arms, periscope cover with a slit, handle
    const hx = s * .90, hz = 1.62;
    P.push(lat([[.275, RY], [.305, RY], [.305, 1.802], [.298, 1.806], [.275, 1.806]], 32).translate(hx, 0, hz));
    R.push(lat([[.20, 1.80], [.268, 1.80], [.268, 1.822], [.254, 1.834, 1], [.12, 1.842, 1], [0, 1.844]], 32).translate(hx, 0, hz), tf(rb(.13, .016, .035, .005), hx + s * .285, 1.83, hz - .07), tf(rb(.13, .016, .035, .005), hx + s * .285, 1.83, hz + .07));
    PD.push(tf(rb(.07, .05, .26, .01), hx + s * .345, 1.815, hz), tf(rb(.16, .046, .08, .01), hx, 1.862, hz + .11));
    S.push(rod([hx + s * .345, 1.845, hz - .14], [hx + s * .345, 1.845, hz + .14], .011, 8), rod([hx - .06, 1.868, hz - .13], [hx + .06, 1.868, hz - .13], .008), rod([hx - .06, 1.838, hz - .13], [hx - .06, 1.868, hz - .13], .008), rod([hx + .06, 1.838, hz - .13], [hx + .06, 1.868, hz - .13], .008));
    Fp(INK, bx(.12, .014, .004, hx, 1.866, hz + .151)); Sb.push(...boltRing([hx, 1.806, hz], UP, .29, 10, .009, .008, .3), cy(.02, .012, 8, hx, 1.848, hz - .02));
    // headlight on a bracket on the front corner of the roof
    const lx = s * 1.34, lz = 1.985, ly = 1.94;
    PD.push(tf(rb(.10, .016, .09, .005), lx, 1.798, lz)); Dk.push(cy(.016, .06, 8, lx, 1.83, lz), latZ([[0, -.085], [.05, -.078, 1], [.08, -.045, 1], [.088, 0, 1], [.088, .012]], 20).translate(lx, ly, lz));
    S.push(latZ([[.088, .012], [.07, .024, 1], [.035, .032, 1], [0, .034]], 20).translate(lx, ly, lz), latZ([[.088, -.002], [.095, -.002], [.095, .014], [.088, .014]], 20).translate(lx, ly, lz));
    // tow cable Ø 32 mm along the roof edge: two runs, a loop at the rear, eyes at the front, three clips over both runs and one on the outer
    const cy0 = ROOF + .017, xo = s * 1.44, xi = s * 1.24, zu = -.98;
    Dk.push(rod([xo, cy0, 1.70], [xo, cy0, zu], .016, 8), rod([xi, cy0, 1.05], [xi, cy0, zu], .016, 8),
      G.tube([[xo, cy0, zu + .02], [xo, cy0, zu], [xo - s * .012, cy0, zu - .05], [xo - s * .05, cy0, zu - .088], [s * 1.34, cy0, zu - .10], [xi + s * .05, cy0, zu - .088], [xi + s * .012, cy0, zu - .05], [xi, cy0, zu], [xi, cy0, zu + .02]], .016, 8),
      torus(.045, .015, xo, cy0, 1.795, PI / 2), torus(.045, .015, xi, cy0, 1.145, PI / 2));
    S.push(cyZ(.021, .07, 10, xo, cy0, 1.72), cyZ(.021, .07, 10, xi, cy0, 1.07));
    for (const z of [.80, -.05, -.82]) { PD.push(tf(rb(.34, .018, .05, .005), s * 1.34, cy0 + .022, z)); for (const x of [1.185, 1.34, 1.495]) { PD.push(bx(.028, .036, .05, s * x, ROOF + .018, z)); Sb.push(bolt(V(s * x, cy0 + .031, z), UP, .009, .008)); } }
    PD.push(tf(rb(.11, .018, .05, .005), xo, cy0 + .022, 1.42), bx(.028, .036, .05, xo - .042, ROOF + .018, 1.42), bx(.028, .036, .05, xo + .042, ROOF + .018, 1.42));
    // thin track-changing cable in a loop on the front half of the side wall, with clips
    Dk.push(rod([wx, 1.72, 1.90], [wx, 1.72, .20], .009, 6), rod([wx, 1.56, 1.72], [wx, 1.56, .20], .009, 6),
      G.tube([[wx, 1.72, .23], [wx, 1.72, .20], [wx, 1.709, .16], [wx, 1.68, .131], [wx, 1.64, .12], [wx, 1.60, .131], [wx, 1.571, .16], [wx, 1.56, .20], [wx, 1.56, .23]], .009, 6),
      torus(.028, .008, wx, 1.72, 1.93, 0, PI / 2, 0, 12), torus(.028, .008, wx, 1.56, 1.75, 0, PI / 2, 0, 12));
    for (const [y, z] of [[1.72, 1.62], [1.72, 1.10], [1.72, .55], [1.56, 1.45], [1.56, .95], [1.56, .45]]) Sb.push(bx(.014, .04, .028, s * (HW + .014), y, z));
    // rear half of the wall: on the right (−X) a bundle of 4 cleaning rods in three holders, on the left a crowbar and a hammer with a wooden handle
    if (m) { for (const [dx, y] of [[.03, 1.565], [.03, 1.607], [.068, 1.565], [.068, 1.607]]) { const x = -(HW + dx); Fp(WOOD, rod([x, y, -2.45], [x, y, -.62], .017, 8)); Dk.push(cyZ(.02, .05, 8, x, y, -2.45), cyZ(.02, .05, 8, x, y, -.62)); }
      for (const z of [-2.25, -1.53, -.82]) { PD.push(tf(rb(.105, .105, .04), -(HW + .047), 1.586, z)); Sb.push(bolt(V(-(HW + .0995), 1.586, z), V(-1, 0, 0), .012, .01)); } }
    else { Dk.push(rod([wx + .012, 1.62, -2.42], [wx + .012, 1.62, -.72], .013, 6), rod([wx + .012, 1.62, -.72], [wx + .03, 1.66, -.64], .013, 6), tf(rb(.07, .075, .15, .01), wx + .03, 1.50, -1.46)); Fp(WOOD, rod([wx + .014, 1.50, -2.30], [wx + .014, 1.50, -1.52], .016, 8));
      for (const z of [-2.15, -1.05]) PD.push(tf(rb(.05, .07, .04), wx + .012, 1.62, z)); PD.push(tf(rb(.05, .06, .04), wx + .014, 1.50, -1.95)); }
    // cooling grille panels: bolted frame, dark floor, slanted louvres, a mesh of rods; filler caps between them
    for (const gz of [-1.57, -2.33]) { const gx = s * 1.09;
      PD.push(tf(rb(.80, .034, .05), gx, 1.807, gz + .27), tf(rb(.80, .034, .05), gx, 1.807, gz - .27), tf(rb(.05, .034, .59), gx - .375, 1.807, gz), tf(rb(.05, .034, .59), gx + .375, 1.807, gz));
      Fp(INK, bx(.70, .004, .49, gx, 1.794, gz)); for (let i = 0; i < 7; i++) P.push(bx(.70, .005, .06, gx, 1.806, gz - .21 + i * .07, .6));
      for (let i = 0; i < 11; i++) PD.push(bx(.70, .007, .007, gx, 1.824, gz - .225 + i * .045)); for (let i = 0; i < 15; i++) PD.push(bx(.007, .007, .49, gx - .315 + i * .045, 1.8245, gz));
      for (const [dx, dz] of [[-.375, -.27], [.375, -.27], [-.375, .27], [.375, .27], [0, -.27], [0, .27]]) Sb.push(bolt(V(gx + dx, 1.824, gz + dz), UP, .011, .009)); }
    PD.push(lat([[0, 1.79], [.075, 1.79], [.075, 1.81], [.06, 1.822, 1], [0, 1.826]], 18).translate(s * .93, 0, -1.95), lat([[0, 1.79], [.055, 1.79], [.055, 1.808], [.045, 1.818, 1], [0, 1.821]], 16).translate(s * 1.27, 0, -1.95));
    S.push(rod([s * .93 - .05, 1.833, -1.95], [s * .93 + .05, 1.833, -1.95], .008));
    // Balkenkreuz (plain straight cross, black and white) on the superstructure side
    Fp('#e9e7df', bx(.003, .34, .125, s * (HW + .0012), 1.62, -.3), bx(.003, .125, .34, s * (HW + .0012), 1.62, -.3)); Fp(INK, bx(.005, .34, .055, s * (HW + .0015), 1.62, -.3), bx(.005, .055, .34, s * (HW + .0015), 1.62, -.3));
  }
  // driver's visor (left): cast frame with 4 bolts, block with a slit, above it a strip with 2 periscope holes; ball mount of the hull machine gun (right) with a flange and 8 bolts
  PD.push(onF(G.rbox(.46, .21, .06, .014), .60, 1.565, .022), onF(rb(.34, .10, .05, .012), .60, 1.565, .062), onF(rb(.30, .045, .05, .01), .60, 1.70, .02));
  Fp(INK, onF(bx(.25, .022, .006), .60, 1.565, .089)); Dk.push(onF(cyZ(.02, .014, 12, 0, 0, 0), .54, 1.70, .046), onF(cyZ(.02, .014, 12, 0, 0, 0), .66, 1.70, .046));
  for (const [dx, dy] of [[-.2, -.08], [.2, -.08], [-.2, .08], [.2, .08]]) Sb.push(bolt(V(.60 + dx, 1.565 + dy, zf(1.565 + dy) + .05), nF, .014, .012));
  PD.push(tf(lat([[0, 0], [.215, 0], [.215, .022], [.19, .03], [.19, .045, 1], [.165, .085, 1], [.11, .125, 1], [.04, .145, 1], [0, .147]], 28), -.72, 1.55, zf(1.55) - .003, PI / 2 - .167));
  Dk.push(rod([-.72, 1.572, zf(1.55) + .12], [-.72, 1.612, zf(1.55) + .36], .017), rod([-.72, 1.568, zf(1.55) + .10], [-.72, 1.588, zf(1.55) + .22], .026, 10));
  Sb.push(...boltRing([-.72, 1.55, zf(1.55) + .019], nF, .2, 8, .012, .011));
  // tenons of the side plates on the edges of the front plate (steel with a weld around)
  for (const s of [1, -1]) for (const y of [1.44, 1.66]) { const fp = (x, yy) => [s * x, yy, zf(yy) + .008]; S.push(onF(bx(.08, .10, .006), s * 1.525, y, .005));
    Wd.push(rod(fp(1.483, y + .052), fp(1.565, y + .052), .006, 5), rod(fp(1.483, y - .052), fp(1.565, y - .052), .006, 5), rod(fp(1.483, y - .052), fp(1.483, y + .052), .006, 5)); }
  // glacis: shovel and axe with wooden handles in clips, bolt rows by the welds
  const yg = z => 1.375 - (z - 2.24) * .2092, onG = (g, x, z, d = 0) => tf(g, x, yg(z) + d * .9788, z + d * .2047, .2062), nG = V(0, .9788, .2047).normalize();
  Fp(WOOD, onG(cyX(.017, .85, 8, 0, 0, 0), -.12, 2.62, .03), onG(cyX(.016, .60, 8, 0, 0, 0), -.50, 2.40, .028));
  Dk.push(onG(rb(.22, .012, .26, .005), .42, 2.62, .012), onG(cyX(.022, .10, 8, 0, 0, 0), .29, 2.62, .03), onG(rb(.045, .035, .17, .006), -.21, 2.42, .019));
  PD.push(onG(rb(.04, .06, .07), -.35, 2.62, .03), onG(rb(.04, .06, .07), .10, 2.62, .03), onG(rb(.04, .055, .065), -.62, 2.40, .0275));
  Sb.push(...boltRow([-.82, yg(2.93), 2.93], [.82, yg(2.93), 2.93], 9, nG), ...boltRow([-.82, yg(2.31), 2.31], [.82, yg(2.31), 2.31], 9, nG));
  // roof: bolt rows by the plate seams, vent between the hatches
  for (const z of [2.055, 1.225, -1.235, -2.645]) Sb.push(...boltRow([-1.48, ROOF, z], [1.48, ROOF, z], 15, UP));
  PD.push(lat([[.09, RY], [.09, 1.815], [.15, 1.815], [.15, 1.828], [.12, 1.85, 1], [.05, 1.862, 1], [0, 1.864]], 24).translate(0, 0, 1.72)); Sb.push(...boltRing([0, ROOF, 1.72], UP, .185, 6, .01, .008));
  // engine deck: middle hatch (red-brown) with a rib, 2 vent mushrooms, handles, hinges and bolts
  R.push(tf(G.rbox(1.16, .032, 1.30, .012, 1), 0, 1.806, -1.95), tf(rb(1.10, .012, .04, .004), 0, 1.827, -1.95));
  for (const z of [-1.60, -2.30]) PD.push(lat([[.10, 1.82], [.10, 1.85], [.185, 1.85], [.185, 1.866], [.15, 1.896, 1], [.06, 1.911, 1], [0, 1.913]], 28).translate(0, 0, z));
  for (const x of [-.40, .40]) for (const z of [-1.40, -2.50]) { S.push(rod([x - .07, 1.85, z], [x + .07, 1.85, z], .009)); for (const dx of [-.07, .07]) Sb.push(cy(.009, .03, 6, x + dx, 1.836, z)); }
  for (const z of [-1.55, -2.35]) PD.push(tf(rb(.10, .04, .14, .01), -.60, 1.812, z));
  Sb.push(...boltRow([-.54, 1.822, -1.335], [.54, 1.822, -1.335], 7, UP), ...boltRow([-.54, 1.822, -2.565], [.54, 1.822, -2.565], 7, UP), ...boltRow([.545, 1.822, -1.50], [.545, 1.822, -2.40], 6, UP));
  // rear plate: jack in brackets (left), wooden block with straps (right), tail light, starter cover, bolt rows
  Dk.push(onR(cyX(.065, .36, 16, 0, 0, 0), 1.02, 1.50, .085), onR(cyX(.085, .03, 16, 0, 0, 0), .835, 1.50, .085), onR(bx(.035, .215, .125), -1.15, 1.52, .058), onR(bx(.035, .215, .125), -.89, 1.52, .058));
  S.push(onR(cyX(.035, .10, 12, 0, 0, 0), 1.25, 1.50, .085), onR(cyX(.05, .02, 12, 0, 0, 0), 1.305, 1.50, .085));
  PD.push(onR(rb(.04, .17, .12), .92, 1.50, .045), onR(rb(.04, .17, .12), 1.14, 1.50, .045), onR(rb(.10, .07, .05), 1.40, 1.42, .02));
  Fp(WOOD, onR(rb(.44, .20, .11, .01), -1.02, 1.52, .054)); Fp('#8e1a14', onR(cyZ(.022, .012, 10, 0, 0, 0), 1.40, 1.42, .048));
  const nT = V(0, -.0995, -.995).normalize(); PD.push(aim(cy(.14, .03, 24), V(0, 1.03, -2.681), nT)); Sb.push(...boltRing([0, 1.0285, -2.696], nT, .115, 6, .012, .011)); S.push(rod([-.05, 1.027, -2.708], [.05, 1.027, -2.708], .009));
  Sb.push(...boltRow([-1.45, 1.755, zr(1.755)], [1.45, 1.755, zr(1.755)], 15, nR), ...boltRow([-1.45, 1.33, zr(1.33)], [1.45, 1.33, zr(1.33)], 15, nR));

  const ms = [mesh(P, mt.prim, true), mesh(S, mt.steel), mesh(Dk, mt.dark), mesh(Wd, mt.weld), mesh(F, mt.flat), mesh(PL, mt.primL, true), mesh(PD, mt.primD, true), mesh(R, mt.red, true), mesh(Sb, mt.steel)];
  ['base', 'steel', 'iron', 'weld', 'flat', 'light', 'cast', 'red', 'bolts'].forEach((k, i) => { ms[i].name = 'tigerWorkshopHull_' + k; }); ms[3].castShadow = ms[8].castShadow = false;
  hull.add(...ms);
  return hull;
}

// ── TURRET (origin in the middle of the bottom edge) ──
function buildTurret(mt) {
  const P = [], PL = [], PD = [], R = [], S = [], Sb = [], Dk = [], Wd = [], turret = new THREE.Group(); turret.name = 'tigerWorkshopTurret';
  const UP = V(0, 1, 0), CZ = TR * Math.sin(TA), yTop = z => z <= CZ ? TYT : TYT - (z - CZ) / (TFZ - CZ) * (TYT - TYF);
  // horseshoe outline: right front corner → tangent → arc round the rear → left front corner; [x, z, nx, nz]
  const N = 60, o = [[TFX, TFZ, Math.cos(TA), Math.sin(TA)]];
  for (let i = 0; i <= N; i++) { const a = TA - i / N * (PI + 2 * TA); o.push([TR * Math.cos(a), TR * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  o.push([-TFX, TFZ, -Math.cos(TA), Math.sin(TA)]);
  const pos = [], nor = [], tri = (a, b, c, n) => { pos.push(...a, ...b, ...c); nor.push(...(n[0].length ? n.flat() : [...n, ...n, ...n])); };
  // roof plate (lighter shade): roof outline 3 cm smaller, 4 mm above the roof
  const K = (TR - .03) / TR, lp = [], ln = [], rf = p => [p[0] * K, yTop(p[1] * K) + .004, p[1] * K], triL = (a, b, c, n) => { lp.push(...a, ...b, ...c); ln.push(...n, ...n, ...n); };
  for (let i = 0; i < o.length - 1; i++) { const p = o[i], q = o[i + 1], bp = [p[0], TYB, p[1]], bq = [q[0], TYB, q[1]], tp = [p[0], yTop(p[1]), p[1]], tq = [q[0], yTop(q[1]), q[1]], np = [p[2], 0, p[3]], nq = [q[2], 0, q[3]];
    tri(bp, bq, tp, [np, nq, np]); tri(bq, tq, tp, [nq, nq, np]);                                              // wall (smooth normals)
    if (i > 0 && i < o.length - 2) { tri([0, TYT, 0], tp, tq, [0, 1, 0]); triL([0, TYT + .004, 0], rf(p), rf(q), [0, 1, 0]); }   // flat rear part of the roof
    tri([0, TYB, .3], bq, bp, [0, -1, 0]); }                                                                    // bottom
  const TL = o[o.length - 2], TRt = o[1], FL = o[o.length - 1], FR = o[0], sl = Math.atan2(TYT - TYF, TFZ - CZ), nf = [0, Math.cos(sl), Math.sin(sl)];
  tri([0, TYT, 0], [TL[0], TYT, TL[1]], [TRt[0], TYT, TRt[1]], [0, 1, 0]);
  tri([TL[0], TYT, TL[1]], [FL[0], TYF, FL[1]], [FR[0], TYF, FR[1]], nf); tri([TL[0], TYT, TL[1]], [FR[0], TYF, FR[1]], [TRt[0], TYT, TRt[1]], nf);   // sloped front part of the roof
  tri([0, TYB, .3], [FR[0], TYB, FR[1]], [FL[0], TYB, FL[1]], [0, -1, 0]);
  triL([0, TYT + .004, 0], rf(TL), rf(TRt), [0, 1, 0]); triL(rf(TL), rf(FL), rf(FR), nf); triL(rf(TL), rf(FR), rf(TRt), nf);
  P.push(raw(pos, nor)); PL.push(raw(lp, ln));
  // welds: roof to wall, roof break, front plate to the walls
  for (let i = 0; i < o.length - 1; i += 2) { const q = o[Math.min(i + 2, o.length - 1)]; Wd.push(rod([o[i][0], yTop(o[i][1]), o[i][1]], [q[0], yTop(q[1]), q[1]], .011, 5)); }
  Wd.push(rod([TRt[0], TYT + .002, CZ], [TL[0], TYT + .002, CZ], .010), rod([FR[0], TYF + .004, TFZ - .03], [FL[0], TYF + .004, TFZ - .03], .010)); for (const s of [1, -1]) Wd.push(rod([s * (TFX + .012), TYB + .02, TFZ - .032], [s * (TFX + .012), TYF, TFZ - .032], .011));
  // points and normals on the wall: arc (angle a from +X toward +Z) and the straight front part (t = 0 front corner, 1 = where it meets the arc)
  const wallPt = (a, y, d = 0) => V((TR + d) * Math.cos(a), y, (TR + d) * Math.sin(a)), wallN = a => V(Math.cos(a), 0, Math.sin(a));
  const sideN = s => V(s * Math.cos(TA), 0, Math.sin(TA)), sidePt = (s, t, y, d = 0) => V(s * (TFX + (TR * Math.cos(TA) - TFX) * t), y, TFZ + (CZ - TFZ) * t).addScaledVector(sideN(s), d);
  const onWall = (g, a, y, d) => g.rotateZ(-PI / 2).translate(TR - d, y, 0).rotateY(-a);
  // turret collar of polished steel (sits round the hull ring) with a bolt ring, below it the low basket cylinder with a floor
  S.push(lat([[1.0, 0], [1.04, 0], [1.04, .09], [1.0, .09], [1.0, 0]], 64)); P.push(lat([[0, -.31], [.82, -.31], [.84, -.29], [.84, .088]], 56)); S.push(lat([[.84, -.30], [.85, -.30], [.85, -.265], [.84, -.265]], 56));
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * PI * 2; Sb.push(bolt(V(Math.cos(a) * 1.04, .045, Math.sin(a) * 1.04), wallN(a), .012, .01)); }
  // turret front plate with tenons on the sides; cast gun mantlet with a boss, a flange with 8 bolts, pin bolts, sight port (left) and machine-gun port (right)
  P.push(tf(G.rbox(1.64, .62, .10, .012), 0, .40, TFZ + .02));
  for (const s of [1, -1]) for (const y of [.27, .53]) S.push(aim(bx(.09, .008, .10), sidePt(s, .075, y, .001), sideN(s)));
  PD.push(tf(G.rbox(1.46, .52, .13, .03), 0, GY, 1.225), tf(G.rbox(.66, .50, .06, .025), 0, GY, 1.305), latZ([[.245, 1.27], [.245, 1.30], [.225, 1.44, 1], [.225, 1.455], [.19, 1.455]], 40).translate(0, GY, 0),
    latZ([[.236, 1.325], [.27, 1.325], [.27, 1.352], [.264, 1.358], [.236, 1.358]], 40).translate(0, GY, 0));
  Sb.push(...boltRing([0, GY, 1.358], V(0, 0, 1), .255, 8, .011, .011, PI / 8)); for (const x of [-.66, .66]) for (const dy of [-.17, 0, .17]) Sb.push(bolt(V(x, GY + dy, 1.29), V(0, 0, 1), .018, .014));
  for (const [x, y, r] of [[.36, GY + .08, .022], [.45, GY + .08, .022], [-.40, GY + .02, .026]]) { Dk.push(cyZ(r, .012, 14, x, y, 1.292)); S.push(torus(r + .006, .005, x, y, 1.293, 0, 0, 0, 14)); }
  // 88 mm gun: collar, sleeve, two barrel steps, round muzzle brake with a bolt ring on the sleeve
  S.push(latZ([[.196, 1.42], [.196, 1.60], [.188, 1.613], [.166, 1.615], [.162, 1.625], [.162, 2.29], [.156, 2.30], [.117, 2.303], [.113, 2.31], [.113, 3.10], [.108, 3.11], [.081, 3.115], [.077, 3.125], [.077, 4.60]], 48).translate(0, GY, 0), brakeGeo().rotateX(PI / 2).translate(0, GY, 0));
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, d = V(Math.cos(a), Math.sin(a), 0); Sb.push(bolt(V(d.x * .089, GY + d.y * .089, 4.652), d, .007, .006)); }
  const bore = new THREE.Mesh(new THREE.CircleGeometry(.052, 20), mt.black); bore.position.set(0, GY, 4.70);
  // stowage bin at the rear (wraps the turret arc, red-brown primer) with a lid, ribs, clasps and hinges
  const binP = (r, w, d0, d1) => { const b = []; for (let i = 0; i <= 14; i++) { const x = -w + i / 14 * 2 * w; b.push([x, -Math.sqrt(r * r - x * x)]); } b.push([w, d0], [w - .06, d1], [-w + .06, d1], [-w, d0]); return b; };
  R.push(prismY(binP(1.07, .66, -1.57, -1.63), .16, .735, .016), prismY(binP(1.068, .672, -1.58, -1.642), .735, .785, .012)); for (const x of [-.30, 0, .30]) R.push(tf(rb(.04, .50, .02, .006), x, .44, -1.634));
  for (const x of [-.42, .42]) { S.push(tf(rb(.05, .09, .014, .004), x, .715, -1.642)); Sb.push(bolt(V(x, .735, -1.649), V(0, 0, -1), .008, .008), bolt(V(x, .69, -1.649), V(0, 0, -1), .008, .008)); } for (const x of [-.5, 0, .5]) S.push(cyX(.014, .10, 8, x, .788, -1.10));
  // commander's drum cupola at the left rear (cast): 5 vision blocks with slits, bolt ring, lid (red-brown) with hinge and handle
  const cx = .38, cz = -.46;
  PD.push(lat([[.455, .805], [.455, .835], [.435, .845], [.43, .85], [.43, 1.05], [.42, 1.075], [.33, 1.08], [.325, 1.08], [.325, 1.07], [0, 1.07]], 48).translate(cx, 0, cz), tf(rb(.13, .024, .08, .006), cx, 1.093, cz - .335));
  R.push(lat([[0, 1.07], [.31, 1.07], [.31, 1.098], [.295, 1.108, 1], [0, 1.11]], 40).translate(cx, 0, cz));
  for (let i = 0; i < 5; i++) { const a = PI / 2 + i / 5 * PI * 2, c = Math.cos(a), s = Math.sin(a); PD.push(tf(rb(.04, .07, .21, .01), cx + c * .437, .985, cz + s * .437, 0, -a, 0)); Dk.push(bx(.006, .018, .15, cx + c * .459, .985, cz + s * .459, 0, -a, 0)); }
  Sb.push(...boltRing([cx, 1.078, cz], UP, .375, 10, .011, .009)); S.push(rod([cx - .07, 1.122, cz + .08], [cx + .07, 1.122, cz + .08], .009), rod([cx - .06, 1.106, cz - .37], [cx + .06, 1.106, cz - .37], .008));
  // loader's hatch (red-brown) in a frame with hinges, handle and lock; vent with a flange
  P.push(tf(rb(.52, .014, .46, .006), -.42, .816, -.25)); R.push(tf(rb(.46, .03, .40, .01), -.42, .826, -.25)); PD.push(tf(rb(.07, .035, .06), -.56, .83, -.475), tf(rb(.07, .035, .06), -.28, .83, -.475));
  S.push(rod([-.49, .862, -.10], [-.35, .862, -.10], .009), rod([-.49, .84, -.10], [-.49, .862, -.10], .009), rod([-.35, .84, -.10], [-.35, .862, -.10], .009)); Sb.push(cy(.02, .012, 8, -.42, .847, -.27), ...boltRow([-.63, .823, -.045], [-.21, .823, -.045], 4, UP, .009, .008));
  PD.push(lat([[.13, .805], [.13, .83], [.11, .855, 1], [.04, .868, 1], [0, .87]], 24).translate(-.30, 0, -.72), lat([[.13, .805], [.165, .805], [.165, .818], [.13, .82]], 24).translate(-.30, 0, -.72)); Sb.push(...boltRing([-.30, .818, -.72], UP, .148, 6, .009, .008));
  // on the wall: 2 pistol ports (left rear, right side) with flanges, round escape hatch at the right rear (red-brown, hinge below, bolt ring, handle), 2 lifting pins at the front sides
  for (const a of [-.62, -PI + .13]) { PD.push(onWall(lat([[0, 0], [.115, 0], [.115, .014], [.088, .016], [.088, .03], [.06, .058, 1], [.03, .068, 1], [0, .07]], 20), a, .46, .01)); Sb.push(...boltRing(wallPt(a, .46, .004).toArray(), wallN(a), .101, 6, .009, .008)); }
  const ea = -PI + .62;
  R.push(onWall(lat([[0, 0], [.25, 0], [.25, .065], [.235, .082], [0, .082]], 36), ea, .44, .032)); PD.push(onWall(G.rbox(.05, .05, .16, .01).translate(0, .025, 0), ea, .16, .02));
  S.push(onWall(rod([-.08, .095, 0], [.08, .095, 0], .010), ea, .44, .032)); Sb.push(...boltRing(wallPt(ea, .44, .05).toArray(), wallN(ea), .205, 8, .014, .012));
  for (const a of [.10, PI - .10]) S.push(aim(cy(.032, .07, 12), wallPt(a, .66, .03), wallN(a)), aim(cy(.048, .016, 12), wallPt(a, .66, .07), wallN(a)));
  // smoke dischargers: 3 tubes on a bracket on each front side
  for (const s of [1, -1]) { PD.push(aim(rb(.16, .03, .30), sidePt(s, .45, .60, .012), sideN(s)));
    for (let j = 0; j < 3; j++) { const az = (22 + j * 20) * PI / 180, el = 38 * PI / 180, d = V(s * Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), b = sidePt(s, .33 + j * .12, .60 + (1 - j) * .035, .07);
      Dk.push(rod(b, b.clone().addScaledVector(d, .25), .046, 12), rod(b.clone().addScaledVector(d, .222), b.clone().addScaledVector(d, .256), .052, 12)); } }
  // lifting eyes: three on the roof + the middle eye for the crane chain (anchors.hook)
  const eye = (x, z, ry, r = .042) => [lat([[0, .805], [.045, .805], [.045, .825], [.03, .835], [0, .835]], 12).translate(x, 0, z), tf(new THREE.TorusGeometry(r, .012, 6, 16), 0, 0, 0, 0, ry).translate(x, .835 + r - .008, z)];
  S.push(...eye(.72, .10, .6), ...eye(-.72, .10, -.6), ...eye(-.05, -.94, PI / 2), lat([[0, .805], [.05, .805], [.05, .83], [.035, .842], [0, .842]], 16).translate(0, 0, .12), new THREE.TorusGeometry(.055, .014, 8, 20).translate(0, .89, .12));

  const ms = [mesh(P, mt.prim, true), mesh(S, mt.steel), mesh(Dk, mt.dark), mesh(Wd, mt.weld), bore, mesh(PL, mt.primL, true), mesh(PD, mt.primD, true), mesh(R, mt.red, true), mesh(Sb, mt.steel)];
  ['base', 'steel', 'iron', 'weld', 'bore', 'light', 'cast', 'red', 'bolts'].forEach((k, i) => { ms[i].name = 'tigerWorkshopTurret_' + k; }); ms[3].castShadow = ms[8].castShadow = false;
  turret.add(...ms);
  return turret;
}

export async function build(ctx, { steelEnv = true } = {}) {
  const mt = { ...mats(ctx) }, wg = wheelGeo(); if (steelEnv) mt.steel = mt.steelN;
  const wm = [mt.wheel, mt.rubber, mt.steel];
  const hull = buildHull(mt), turret = buildTurret(mt);
  // the primer's environment strength follows the scene environment (light states may blend frame by frame)
  const primSync = (r, scene) => { const e = scene.environmentIntensity ?? 1, k = e * mt.prim.userData.envK; for (const m of mt.paints) m.envMapIntensity = k; mt.steelN.envMapIntensity = Math.min(e, STEEL_EMAX); };
  for (const g of [hull, turret]) for (const c of g.children) c.onBeforeRender = primSync;
  const anchors = { ring: [0, ROOF, RZ], muzzle: [0, GY, MUZ], gunAxisY: GY, hook: [0, .89, .12],
    axles: [1, -1].flatMap(s => AXZ.map(z => [s * AXX, AXY, z])) };                                             // 0–7 left side front to back, 8–15 right
  return { hull, turret, anchors,
    wheel() { return G.mesh(wg, wm); },
    wheels(n) { const m = new THREE.InstancedMesh(wg, wm, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; } };
}

// demo: ?m=props/tiger_workshop on the sheet stage (world/showcase.js); views in the header. Stands and chain are demo props (a film brings its own gantry).
// Views 7–9 rebuild cameras of the original world demo: the tank is turned so the camera stands to the sun as in that world (yaw = AZ − camera azimuth) or by a fixed yaw.
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js');
  const tg = await build(ctx), A = tg.anchors, rig = new THREE.Group(), stands = new THREE.Group(), wh = new THREE.Group(), LIFT = .15;
  ctx.scene.add(rig, wh); rig.add(tg.hull, tg.turret, stands); wh.visible = false;
  const stand = lat([[0, 0], [.22, 0], [.22, .03], [.05, .10], [.05, .59], [.09, .605], [.09, .62], [0, .62]], 16);
  for (const [x, z] of [[.7, 1.9], [-.7, 1.9], [.7, -2.0], [-.7, -2.0]]) stands.add(G.mesh(stand, M.iron(.5), x, 0, z));
  const chain = G.mesh(new THREE.CylinderGeometry(.02, .02, 5, 6), M.iron(.5)); rig.add(chain);
  const row = tg.wheels(6), mx = new THREE.Matrix4(); for (let i = 0; i < 6; i++) row.setMatrixAt(i, mx.makeTranslation(0, .054, 2.3 - i * .93)); row.instanceMatrix.needsUpdate = true;
  const up = tg.wheel(); up.position.set(.75, .40, .3); up.rotation.set(0, .55, PI / 2); wh.add(row, up);
  const pose = gap => { tg.hull.position.y = LIFT; tg.turret.position.set(A.ring[0], A.ring[1] + LIFT + gap, A.ring[2]);
    chain.visible = gap > 0; chain.position.set(A.ring[0] + A.hook[0], A.ring[1] + LIFT + gap + A.hook[1] + 2.5, A.ring[2] + A.hook[2]); };
  const turn = (yaw, p) => [p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw), p[1], -p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)];   // tank frame → world with the rig turned by yaw
  const AZ = .406, view = (cam, look, fov, gap, yaw = AZ - Math.atan2(cam[0], cam[2]), wheels = false) => ({ pos: turn(yaw, cam), look: turn(yaw, look), fov, state: 'yard_spring',
    set() { rig.rotation.y = wh.rotation.y = yaw; pose(gap); rig.visible = !wheels; wh.visible = wheels; } });
  const views = [view([-3.16, 1.30, 4.68], [-.45, 1.75, 1.2], 60, .55, 1.0), view([-9.0, 4.4, 13.6], [-.3, 2.1, 1.2], 46, 1), view([1.1, 2.3, 5.6], [-.05, 0, .3], 40, 0, 0, true)];
  pose(.55); rig.updateMatrixWorld(true);
  const box = new THREE.Box3(); for (const o of [tg.hull, tg.turret, stands]) box.expandByObject(o);        // frame the tank, not the chain
  return showcase(ctx, rig, { box, front: 'z', fit: .72, views, onView() { rig.rotation.y = wh.rotation.y = 0; pose(.55); rig.visible = true; wh.visible = false; } });
}
