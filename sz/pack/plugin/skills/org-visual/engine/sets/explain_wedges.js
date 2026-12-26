// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/explain_wedges.js: SLOPE WEDGES, a motion-design explainer IN the world (no board, no text other than the two numbers) for words like "half as steep".
// Two ramps grow out of the snow side by side with the SAME height H: a steep red one (default "4.5 %", 9 m long) and a gentle turquoise one (default "2.2 %", 18 m, twice as long).
// Slopes are exaggerated: atan(2.6 / 9) = 16.1°, atan(2.6 / 18) = 8.2°. Solid wedges in the colours of the lines of sets/explain_loops.js (copied here so this file stands alone),
// a glowing tube on every upper edge (fresnel shader: additive, the target alpha stays), faintly glowing faces (brightest under the slope edge), a snow berm at the foot.
// The number of each ramp stands on a short stem at its top end: painted with kit/letter.js (Superclarendon, the style of the grade boards), 16 cut-out layers deep (.3 m), glowing digits.
// Units: metres, Y up. Size: 18.4 m × 4.4 m plan (default lengths), 2.6 m high + numbers (1.3 m cap height on a .36 m stem).
//
//   const WG = await build(ctx, { p | origin, yaw = 0, scale = 1, side = 1, parent, text, colors, len, grade })
//     p / origin = ground point of the common low end (middle between the two ramps; Vector3 or [x, y, z], default (30, 0, 27) = in front of the portal massif).
//     Local +X = uphill, group.rotation.y = yaw (yaw 0 → the ramps rise toward world +X; +yaw turns +X toward −Z).
//     The turquoise ramp lies on local +Z · side, the red one on −Z · side: shoot from the turquoise side (the red slope then rises above the turquoise one). Numbers face +Z · side unless `face` is set.
//     text: { old: '4.5 %', neu: '2.2 %' } · colors: { old: {…}, neu: {…} } overrides of WEDGE (col / core = linear HDR edge glow, hex / light = digits, body / dark = solid)
//     len: { old: 9, neu: 18 } ramp lengths in m (same height, so the drawn slopes are H / len) · grade: { old, neu } instead of len: the steeper one is 9 m, the other 9 · steep / gentle
//   WG.set({ old: k, neu: k, face: Vector3 | null, glow = 1 })   (keys left out keep their value; `new` is accepted for neu)
//     k 0-1: 0 = invisible; 0 → .8 the wedge grows out of the snow from its low end (a similar triangle, so the slope angle is right at every k) with a small overshoot; .8 → 1 the number pops in.
//     face = world point the numbers turn to (the camera); glow scales edges, faces and digits.
//   WG.old / WG.neu: { len, top (Vector3, world: top end of the ramp), num (group) } · WG.dims { H, W, GAP } · WG.cams { threeQuarter, side, numbers, close } (world, after placement)
// Light and sky: any exterior; the demo shows it on the pack portal at night (state moon, the portal's sky) and by day (state day + world/skies.js snow_day).
// Example: const WG = await build(ctx, { p: [30, 0, 27] }); WG.set({ old: 1, neu: .6, face: ctx.camera.position });
// Deterministic (no Math.random, no Date).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as LT from '../kit/letter.js';
const { G } = M;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, UP = V3(0, 1, 0);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const back = (t, c = 1.25) => { t = clamp(t); const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

// colours of the explain_loops lines (col = edge, core = centre, linear HDR; hex / light = digit colours) + solid body colours
export const WEDGE = { old: { col: [5.0, .36, .22], core: [7.5, 2.4, 1.6], hex: '#ff3a26', light: '#ff7a5e', body: '#bd2a1b', dark: '#70160e', text: '4.5 %', len: 9 },
  neu: { col: [.2, 2.7, 5.0], core: [2.6, 5.8, 7.4], hex: '#2fd2ff', light: '#8eeaff', body: '#1697ba', dark: '#0a546c', text: '2.2 %', len: 18 } };
export const DIM = { H: 2.6, W: 1.6, GAP: 1.2 };

const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const EDGE_VS = `uniform float uR, uScale; varying vec3 vN, vV;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal); w.xyz += n * uR * (uScale - 1.); vN = n; vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const EDGE_FS = `uniform vec3 uCol, uCore; uniform float uGain, uMode; varying vec3 vN, vV;
  void main(){ float f = abs(dot(normalize(vN), normalize(vV))); vec3 c = uMode < .5 ? mix(uCol, uCore, pow(f, 3.)) * smoothstep(0., .45, f) : uCol * pow(f, 2.2) * .3; gl_FragColor = vec4(c * uGain, 1.); }`;

// solid wedge: slope, two sides, back; it reaches d below the ground. uv = (x / L, y / H): the face glow is a function of the distance below the slope edge
function wedgeGeo(L, H, Wd, d = .6) {
  const z0 = -Wd / 2, z1 = Wd / 2, pos = [], nor = [], uv = [], sl = Math.hypot(L, H), b = -d / H;
  const quad = (P, n, T) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...P[i]); nor.push(...n); uv.push(...T[i]); } };
  quad([[0, 0, z1], [L, H, z1], [L, H, z0], [0, 0, z0]], [-H / sl, L / sl, 0], [[0, 0], [1, 1], [1, 1], [0, 0]]);
  quad([[0, -d, z1], [L, -d, z1], [L, H, z1], [0, 0, z1]], [0, 0, 1], [[0, b], [1, b], [1, 1], [0, 0]]);
  quad([[0, -d, z0], [0, 0, z0], [L, H, z0], [L, -d, z0]], [0, 0, -1], [[0, b], [0, 0], [1, 1], [1, b]]);
  quad([[L, -d, z1], [L, -d, z0], [L, H, z0], [L, H, z1]], [1, 0, 0], [[1, b], [1, b], [1, 1], [1, 1]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
function edgeGeo(L, H, Wd, r) {
  const z0 = -Wd / 2, z1 = Wd / 2, list = [], q = new THREE.Quaternion();
  const seg = (a, b2, rr) => { const d = b2.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(rr, rr, l, 14, 1, true); g.applyQuaternion(q.setFromUnitVectors(UP, d.normalize()));
    const m = a.clone().add(b2).multiplyScalar(.5); g.translate(m.x, m.y, m.z); list.push(g); };
  for (const z of [z0, z1]) { seg(V3(0, 0, z), V3(L, H, z), r); seg(V3(L, H, z), V3(L, 0, z), r * .62);
    for (const [x, y] of [[0, 0], [L, H]]) list.push(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z)); }
  seg(V3(L, H, z0), V3(L, H, z1), r); seg(V3(0, 0, z0), V3(0, 0, z1), r);
  return G.merge(list);
}
const glowTex = () => M.memo('explain_wedge_grad', () => { const n = 256, cv = LT.canvas(n, n), c = cv.getContext('2d'), id = c.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1), v = 1 - j / (n - 1), k = Math.round(255 * (.16 + .84 * Math.exp(-Math.max(u - v, 0) * 5.5))), o = (j * n + i) * 4;
    id.data[o] = id.data[o + 1] = id.data[o + 2] = k; id.data[o + 3] = 255; }
  c.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t; });
const snowMat = () => M.memo('explain_snow', () => new THREE.MeshStandardMaterial({ color: '#eef3fb', roughness: .86, metalness: 0, envMapIntensity: .9 }));

// number: three canvases (painted face, white silhouette for the depth layers, glow mask); cap height CAP m
async function makeNumber(C, CAP = 1.3, DEPTH = .3, NL = 16) {
  await LT.ready();
  // the space before % becomes a thin space (tighter, as in print)
  const w = 1280, h = 512, text = C.text.replace(' ', '\u2009'), txt = { size: 340, maxW: w - 100, wear: 0, drop: 0, block: null };
  const mk = draw => { const cv = LT.canvas(w, h), c = cv.getContext('2d'); return { cv, m: draw(c) }; };
  const face = mk(c => { c.fillStyle = 'rgba(255,255,255,0.004)'; c.fillRect(0, 0, w, h); return LT.type(c, text, w / 2, h / 2, { ...txt, fill: C.light, fill2: C.hex, line: '#f6ead0', lw: .03, sheen: .3 }); });
  const sil = mk(c => LT.type(c, text, w / 2, h / 2, { ...txt, fill: '#ffffff', line: '#ffffff', lw: .03, sheen: 0 }));
  const glow = mk(c => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); return LT.type(c, text, w / 2, h / 2, { ...txt, fill: '#ffffff', line: null, lw: 0, sheen: 0 }); });
  // yb = text bottom relative to the plane centre
  const m = face.m, sc = CAP / Math.max(1, m.bottom - m.top), pw = w * sc, ph = h * sc, yb = (h / 2 - m.bottom) * sc;
  const grp = new THREE.Group(), layers = [];
  for (let i = 1; i <= NL; i++) layers.push(new THREE.PlaneGeometry(pw, ph).translate(0, 0, -DEPTH * i / NL));
  const sideM = new THREE.MeshStandardMaterial({ color: C.dark, map: LT.tex(sil.cv), alphaTest: .5, side: THREE.DoubleSide, roughness: .6, metalness: 0, emissive: new THREE.Color(C.hex), emissiveIntensity: .1 });
  const faceM = new THREE.MeshStandardMaterial({ map: LT.tex(face.cv), alphaTest: .5, roughness: .45, metalness: 0, emissive: new THREE.Color(C.hex), emissiveMap: LT.tex(glow.cv), emissiveIntensity: .9 });
  const body = G.mesh(G.merge(layers), sideM), front = G.mesh(new THREE.PlaneGeometry(pw, ph), faceM); grp.add(body, front);
  // text bottom at y = 0, depth centred on the pivot
  grp.position.set(0, -yb, DEPTH / 2);
  return { group: grp, faceM, sideM, width: m.width * sc, cap: CAP };
}

const A3 = a => a && a.isVector3 ? a.clone() : V3(...(a || [0, 0, 0]));
export async function build(ctx, o = {}) {
  const { yaw = 0, scale = 1, side = 1, parent = null } = o, p = A3(o.p ?? o.origin ?? [30, 0, 27]);
  const lens = o.len ? { ...o.len } : o.grade ? (() => { const gm = Math.max(o.grade.old, o.grade.neu); return { old: 9 * gm / o.grade.old, neu: 9 * gm / o.grade.neu }; })() : {};
  const CC = k => ({ ...WEDGE[k], ...(o.colors?.[k] || {}), text: o.text?.[k] ?? o.colors?.[k]?.text ?? WEDGE[k].text, len: lens[k] ?? WEDGE[k].len });
  const group = new THREE.Group(); group.name = 'explain_wedges'; group.position.copy(p); group.rotation.y = yaw; group.scale.setScalar(scale); (parent || ctx.scene).add(group);
  const { H, W: Wd, GAP } = DIM, R = .075, STEM = .36;
  const make = async (C, zc) => {
    const L = C.len, root = new THREE.Group(), grow = new THREE.Group(); root.position.z = zc; root.add(grow); group.add(root);
    const bodyM = new THREE.MeshStandardMaterial({ color: C.body, roughness: .5, metalness: 0, emissive: new THREE.Color(C.hex), emissiveMap: glowTex(), emissiveIntensity: .32 });
    grow.add(G.mesh(wedgeGeo(L, H, Wd), bodyM));
    const eg = edgeGeo(L, H, Wd, R), EU = { uR: { value: R }, uCol: { value: new THREE.Vector3(...C.col) }, uCore: { value: new THREE.Vector3(...C.core) }, uGain: { value: 1 } };
    for (const [mode, sc] of [[0, 1], [1, 3.4]]) { const m = new THREE.Mesh(eg, new THREE.ShaderMaterial({ uniforms: { ...EU, uMode: { value: mode }, uScale: { value: sc } }, vertexShader: EDGE_VS, fragmentShader: EDGE_FS, ...ADD }));
      m.frustumCulled = false; m.renderOrder = 6 + mode; grow.add(m); }
    const berm = G.mesh(new THREE.SphereGeometry(1, 28, 10, 0, 2 * PI, 0, PI / 2), snowMat(), L / 2, -.08, 0); berm.scale.set(L / 2 + .8, .34, Wd / 2 + .6); berm.castShadow = false; grow.add(berm);
    // number on a stem at the top end
    const pivot = new THREE.Group(), N = await makeNumber(C); pivot.position.set(L - .3, H, 0); root.add(pivot);
    pivot.add(G.mesh(new THREE.CylinderGeometry(.06, .075, STEM + .1, 14), bodyM, 0, STEM / 2 - .05, 0)); N.group.position.y += STEM; pivot.add(N.group);
    return { C, L, root, grow, pivot, bodyM, EU, N, k: -1, len: L, num: pivot, top: V3(0, 0, 0), local: V3(L - .3, H, zc) };
  };
  const zc = (GAP + Wd) / 2 * side, old = await make(CC('old'), -zc), neu = await make(CC('neu'), zc);
  const st = { old: 0, neu: 0, face: null, glow: 1 }, v = V3(0, 0, 0);
  const pose = (X, k) => { X.root.visible = k > 0; if (!X.root.visible) return;
    const s = Math.max(1e-4, back(k / .8, 1.25)), kn = clamp((k - .8) / .2); X.grow.scale.set(s, s, 1);
    X.pivot.visible = kn > 0; X.pivot.scale.setScalar(Math.max(1e-4, back(kn, 1.7)));
    if (st.face) { group.worldToLocal(v.copy(st.face)); X.pivot.rotation.y = Math.atan2(v.x - X.local.x, v.z - X.local.z); } else X.pivot.rotation.y = side < 0 ? PI : 0;
    X.EU.uGain.value = st.glow; X.bodyM.emissiveIntensity = .32 * st.glow; X.N.faceM.emissiveIntensity = .9 * st.glow; X.N.sideM.emissiveIntensity = .1 * st.glow; };
  function set(q = {}) {
    if (q.old !== undefined) st.old = clamp(q.old); const nk = q.neu ?? q.new; if (nk !== undefined) st.neu = clamp(nk);
    if (q.face !== undefined) st.face = q.face ? q.face.clone() : null; if (q.glow !== undefined) st.glow = q.glow;
    group.updateWorldMatrix(true, false); pose(old, st.old); pose(neu, st.neu);
    group.updateMatrixWorld(true); for (const X of [old, neu]) group.localToWorld(X.top.copy(X.local));
  }
  set({});
  // named cameras in the wedges' frame (+X uphill, +Z the turquoise side), returned in world coordinates [x, y, z, tx, ty, tz, fov]
  const loc = a => V3(a[0], a[1], a[2] * side).multiplyScalar(scale).applyAxisAngle(UP, yaw).add(p).toArray();
  const cam = (pos, look, fov) => [...loc(pos), ...loc(look), fov];
  const cams = { threeQuarter: cam([-18, 7, 28], [9.8, 2.3, -.8], 46), side: cam([10.5, 5, 52], [10.5, 2.6, 0], 44), numbers: cam([-12, 5, 20], [10, 2.6, 0], 40), close: cam([1, 4.2, 15], [9.5, 2.6, 0], 46) };
  return { group, set, old, neu, dims: DIM, state: st, cams, origin: p.clone() };
}
export async function demo(ctx) { return (await import('./explain_wedges_demo.js')).demo(ctx); }
