// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_dress.js: world dressing and snow detail. A layer on top of sets/portal.js and sets/alpine_valley.js (those are not edited).
//   const DR = await build(ctx, { W, V, k = 1 })   (W = portal world, V = alpine_valley result; legacy build(ctx, W, VL) works) → { group, set({ k }), stats, items, U, check(), cams }
//     k = 1 dressing and snow detail on (default); k = 0 = the plain portal look (group hidden, uSnowK = 0: the shader gives exactly the original output, e.g. for the pack's hook views).
//     cams = VIEWS by name (campLane, river, yard, pass), lit with alpine_valley setLight. The hook-view box and clear circles below stay empty so the shipped example hook is unchanged.
// (a) SNOW: onBeforeCompile patch on W.mats.ground / far / snow / snowP: snowdrift relief in world coordinates (normal, ~4 m and ~0.4 m, fading with distance by pixel
//     size), sparse glints (world-space cells, cell size ~2.5 px, dependent on view and key light, none in shadow), a cooler and less saturated shadow side.
// (b) DRESSING (InstancedMesh, vertex colours, snow on everything): ploughed snow banks along the tracks, snowdrifts, boulders, stacks of sleepers and rails, telegraph poles with wires,
//     snow fences, camp (footprints, sledge tracks, firewood, barrels, sledge), yard (crates, barrels, handcart), river (ice floes, stones, reeds), PASS ledge (crates, barrels).
// Rules: nothing closer than 3.0 m to a track axis (axes from VL.net.pieces), nothing in the riverbed except ice floes, nothing in the hook-view box x −30…45 × z −60…34, clear 6 m circles at (−8, 5) and (−45, 26),
//     clear wedge box x −76…−54 × z 1…14 (CLEAR_BOX), clear flight corridor of the runaway train (VL.wreck.fly → wreck). Telegraph: north of the old line (z = 10) and west of the x = 0 line (x = −6). Height = VL.groundY (min. under the footprint − 2 cm), PASS ledge = highest world surface below the point.
//     Whatever already stands in the world (trees, boulders, log cabins, bridges, rock) is found from the triangles of W.group / VL.group / alpine_massif (1 m grid), so nothing overlaps.
// Deterministic (seeded rng), no Math.random or Date. Debug: ?dress=0 (module off) · snow (shader only) · props (dressing only); api.force = 0 | 1 | null overrides set().
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { rng, fbm } = M;
const PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), NO = {};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
export const HOOK_BOX = { x0: -30, x1: 45, z0: -60, z1: 34 }, CLEAR = [[-8, 5, 6], [-45, 26, 6]], TRACK_MIN = 3.0;
export const CLEAR_BOX = [[-76, 1, -54, 14]];   // [x0, z0, x1, z1] with no props (grade wedges 4.5% / 2.2%), snow shader only

// ── (a) snow ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const A1 = '.6', A2 = '.11', A3 = '.03', M1 = ['vec2(.125, .04)', 'vec2(-.075, .26)'], M2 = ['vec2(.42, .13)', 'vec2(-.25, .85)'], M3 = ['vec2(1.15, .35)', 'vec2(-.8, 2.7)'];   // height (m) and scale of the three relief layers: ~5 m, ~1.3 m, ~0.4 m
const VERT = `
#ifdef USE_INSTANCING
  vDrW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
#else
  vDrW = (modelMatrix * vec4(transformed, 1.)).xyz;
#endif`;
const F_HEAD = `uniform float uSnowK; uniform vec4 uSnowP; varying vec3 vDrW;
float drH(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 drN(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = drH(i), b = drH(i + vec2(1., 0.)), c = drH(i + vec2(0., 1.)), d = drH(i + vec2(1., 1.)), k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x)); }
float drS(vec2 p, float cell, vec3 hv) { vec2 g = p / cell, id = floor(g), f = fract(g) - .5;
  vec3 n = normalize(vec3((drH(id * 1.7 + 3.1) - .5) * 3.2, 1., (drH(id + 71.7) - .5) * 3.2));
  return step(.72, drH(id + 17.3)) * pow(max(dot(n, hv), 0.), 140.) * smoothstep(.46, .12, length(f)); }
`;
const F_A = `vec2 drP = vDrW.xz; float drFw = max(length(dFdx(drP)), length(dFdy(drP))), drF1 = 0., drHt = .5; vec2 drG = vec2(0.);
if (uSnowK > 0.) { drF1 = 1. - smoothstep(.1, .45, drFw * .3); float drF2 = 1. - smoothstep(.1, .45, drFw * .9), drF3 = 1. - smoothstep(.1, .45, drFw * 2.8);
  vec3 dn1 = drN(vec2(dot(drP, ${M1[0]}), dot(drP, ${M1[1]}))); drHt = dn1.x; drG = ${A1} * drF1 * (dn1.y * ${M1[0]} + dn1.z * ${M1[1]});
  if (drF2 > 0.) { vec3 dn2 = drN(vec2(dot(drP, ${M2[0]}), dot(drP, ${M2[1]})) + 1.7 * dn1.x); drG += ${A2} * drF2 * (dn2.y * ${M2[0]} + dn2.z * ${M2[1]}); drHt = mix(drHt, .5 * (drHt + dn2.x), .6 * drF2); }
  if (drF3 > 0.) { vec3 dn3 = drN(vec2(dot(drP, ${M3[0]}), dot(drP, ${M3[1]})) + 2.5 * dn1.x); drG += ${A3} * drF3 * (dn3.y * ${M3[0]} + dn3.z * ${M3[1]}); } }
`;
const F_B = `
if (uSnowK > 0.) diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.86, .92, 1.), vec3(1.02), smoothstep(.25, .75, drHt)), uSnowK * uSnowP.w * drF1);`;
const F_N = `
if (uSnowK > 0.) { vec3 drNw = inverseTransformDirection(normal, viewMatrix); float drW = smoothstep(.25, .7, drNw.y) * uSnowK * uSnowP.x;
  drNw = normalize(drNw - drW * vec3(drG.x, 0., drG.y)); normal = normalize((viewMatrix * vec4(drNw, 0.)).xyz); }`;
const F_L = `
if (uSnowK > 0.) { float drLd = dot(reflectedLight.directDiffuse, vec3(.3, .59, .11)), drLi = dot(reflectedLight.indirectDiffuse, vec3(.3, .59, .11));
  float drSh = (1. - smoothstep(.08, .5, drLd / (drLd + drLi + 1e-5))) * uSnowK * uSnowP.z;
  reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(drLi), .2 * drSh) * mix(vec3(1.), vec3(.92, .97, 1.06), drSh);
#if NUM_DIR_LIGHTS > 0
  vec3 drHv = normalize(directionalLights[0].direction + normalize(vViewPosition));
#else
  vec3 drHv = normalize(vViewPosition);
#endif
  drHv = inverseTransformDirection(drHv, viewMatrix);
  float drLod = max(0., log2(drFw / .011)), drL0 = floor(drLod), drC = .028 * exp2(drL0);
  float drSp = mix(drS(drP, drC, drHv), drS(drP, drC * 2., drHv), drLod - drL0);
  reflectedLight.directSpecular += reflectedLight.directDiffuse * (drSp * 2.6 * uSnowK * uSnowP.y); }`;
const patched = new WeakSet();
// p = [relief, glints, shadow side, drift colour] (strength for the given material)
export function patchSnow(mat, U, p) {
  if (!mat || patched.has(mat)) return mat; patched.add(mat);
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey, P = { value: new THREE.Vector4(...p) };
  mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); sh.uniforms.uSnowK = U.k; sh.uniforms.uSnowP = P;
    sh.vertexShader = 'varying vec3 vDrW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
    sh.fragmentShader = F_HEAD + sh.fragmentShader.replace('#include <color_fragment>', F_A + '#include <color_fragment>' + F_B)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + F_N).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + F_L); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|alpine_dress'; mat.needsUpdate = true; return mat; }

// ── shapes: vertex-coloured parts, merged into one geometry per type ───────────────────────────────────────────────────────
const C3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const SN = C3('#f3f6fc'), ICE = C3('#a9c8e6'), TIE = ['#4b3a2c', '#57422f', '#43342a'].map(C3), RAIL = C3('#4d342a'), POLE = C3('#5c4837'), ARM = C3('#4a3a2e'), GLS = C3('#9fd0c4'),
  FW = ['#7d6549', '#6c573f', '#8a7152'].map(C3), BARK = ['#7c5d40', '#8f6e4a', '#6d5138'].map(C3), LEND = C3('#d0aa74'), BRL = C3('#80583a'), HOOP = C3('#2b2a2c'),
  CR = C3('#ab8a5e'), CR2 = C3('#80643f'), IRN = C3('#2e2f34'), REED = ['#bb9d5e', '#a78b52'].map(C3), HEAD = C3('#5a3d2a');
const T4 = new THREE.Matrix4(), E3 = new THREE.Euler(), Q4 = new THREE.Quaternion(), V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1);
function tint(g, col, fn) { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const c = fn ? fn(g, i) : col; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = ONE) => g.applyMatrix4(T4.compose(V(x, y, z), Q4.setFromEuler(E3.set(rx, ry, rz)), s));
const box = (w, h, d, c, ...p) => at(tint(new THREE.BoxGeometry(w, h, d), c), ...p), rb = (w, h, d, r, c, ...p) => at(tint(M.G.rbox(w, h, d, r, 1), c), ...p);
const cyl = (r0, r1, h, n, c, ...p) => at(tint(new THREE.CylinderGeometry(r0, r1, h, n), c), ...p);
const logG = (r, l, k, ...p) => at(tint(new THREE.CylinderGeometry(r, r, l, 8), null, (g, i) => Math.abs(g.attributes.normal.getY(i)) > .9 ? LEND : BARK[k % 3]), ...p);
const dome = (r, h, ...p) => { const g = tint(new THREE.SphereGeometry(r, 12, 5, 0, PI * 2, 0, PI / 2), SN); g.scale(1, h / r, 1); return at(g, ...p); };
function crateL(snow = true) { const L = [rb(.9, .66, .7, .02, CR, 0, .33, 0)];
  for (const zParam of [-1, 1]) { for (const sx of [-1, 1]) L.push(box(.09, .66, .03, CR2, sx * .4, .33, zParam * .355)); for (const y of [.045, .615]) L.push(box(.9, .09, .03, CR2, 0, y, zParam * .355)); L.push(box(.07, .82, .03, CR2, 0, .33, zParam * .357, 0, 0, zParam * .93)); }
  for (const sx of [-1, 1]) for (const y of [.045, .615]) L.push(box(.03, .09, .7, CR2, sx * .455, y, 0));
  if (snow) L.push(rb(.93, .11, .73, .05, SN, 0, .71, 0)); return L; }
function geos() { const G = {}, mg = L => M.G.merge(L);
  { const R = rng(11), L = [];                                                                           // sleeper stack 3 × 4, snow cap
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const o = -.96 + i * .64 + (R() - .5) * .06, y = .1 + k * .2, c = TIE[(i + k) % 3], j = (R() - .5) * .1, a = (R() - .5) * .04;
      L.push(k % 2 ? rb(.235, .2, 2.6, .02, c, o, y, j, 0, a) : rb(2.6, .2, .235, .02, c, j, y, o, 0, a)); }
    L.push(rb(2.5, .13, 2.45, .06, SN, 0, .665, 0), rb(1.5, .12, 1.3, .06, SN, .25, .75, -.2, 0, .5)); G.sleepers = mg(L); }
  { const L = []; for (const x of [-3, 0, 3]) L.push(rb(.235, .2, 1.3, .02, TIE[0], x, .1, 0));          // 9 m rails on three bearers
    for (let i = 0; i < 6; i++) L.push(box(9, .13, .075, RAIL, 0, .265, -.45 + i * .18)); for (let i = 0; i < 4; i++) L.push(box(9, .13, .075, RAIL, .2, .395, -.27 + i * .18));
    L.push(rb(8.7, .08, .66, .035, SN, .2, .5, 0), rb(3.2, .07, .3, .03, SN, -2.4, .34, .38)); G.rails = mg(L); }
  { const L = [cyl(.1, .14, 7.7, 10, POLE, 0, 3.55, 0), box(1.9, .11, .13, ARM, 0, 6.75, .11), box(1.5, .11, .13, ARM, 0, 6.2, .11), dome(.12, .09, 0, 7.4, 0)];   // telegraph pole, 2 cross-arms, 4 insulators
    for (const s of [-1, 1]) { L.push(cyl(.045, .06, .15, 8, GLS, s * .82, 6.88, .11), cyl(.045, .06, .15, 8, GLS, s * .62, 6.33, .11), box(.05, .62, .05, ARM, s * .3, 6.46, .11, 0, 0, s * .8)); }
    L.push(rb(1.5, .05, .15, .02, SN, 0, 6.83, .11), rb(1.1, .05, .15, .02, SN, 0, 6.28, .11)); G.pole = mg(L); }
  { const a = .3, ca = Math.cos(a), sa = Math.sin(a), L = [];                                              // 4 m snow fence, leaning downwind (+Z), struts
    for (const x of [-1.85, 0, 1.85]) L.push(box(.1, 2, .1, FW[1], x, .95 * ca, .95 * sa - .5, a), box(.08, 1.45, .08, FW[1], x, .62, .215, -.495));
    for (let i = 0; i < 5; i++) { const h = .32 + i * .36; L.push(box(4, .21, .035, FW[i % 3], 0, h * ca, h * sa - .56, a)); }
    L.push(rb(4, .08, .11, .03, SN, 0, 1.9 * ca, 1.86 * sa - .55)); G.fence = mg(L); }
  { const R = rng(12), L = []; for (const sx of [-1, 1]) for (const zParam of [-1, 1]) L.push(box(.09, 1.25, .09, TIE[0], sx * 1.02, .62, zParam * .3));   // log stack between stakes
    for (let r = 0; r < 5; r++) { const n = r % 2 ? 7 : 8; for (let i = 0; i < n; i++) L.push(logG(.115 + R() * .012, .8 + R() * .12, i + r, -.84 + i * .24 + (r % 2) * .12, .125 + r * .215, (R() - .5) * .08, PI / 2)); }
    L.push(rb(2, .14, .92, .06, SN, 0, 1.18, 0), rb(1.1, .12, .7, .05, SN, -.3, 1.27, .02)); G.woodpile = mg(L); }
  { const L = [tint(M.G.lathe([[.27, 0], [.33, .2], [.355, .46], [.33, .72], [.27, .92]], 14), BRL), cyl(.27, .27, .02, 14, BRL, 0, .91, 0), dome(.275, .12, 0, .92, 0)];   // barrel with hoops
    for (const [y, r] of [[.16, .328], [.46, .362], [.76, .328]]) L.push(cyl(r, r, .05, 14, HOOP, 0, y, 0)); G.barrel = mg(L); }
  G.crate = mg(crateL());
  { const A = mg(crateL(false)).applyMatrix4(T4.compose(V(-.5, 0, 0), Q4.setFromEuler(E3.set(0, .1, 0)), ONE)), B = mg(crateL()).applyMatrix4(T4.compose(V(.52, 0, .05), Q4.setFromEuler(E3.set(0, -.15, 0)), ONE)),
      Cc = mg(crateL()).applyMatrix4(T4.compose(V(-.38, .66, 0), Q4.setFromEuler(E3.set(0, .4, 0)), ONE)); G.crates3 = mg([A, B, Cc]); }
  { const L = [rb(1.7, .07, .95, .02, CR, 0, .62, 0), box(.04, .22, .95, CR2, .85, .76, 0), rb(.6, .06, .9, .03, SN, -.5, .685, 0)];   // handcart with a crate
    for (const s of [-1, 1]) { L.push(box(1.7, .22, .04, CR2, 0, .76, s * .47), at(tint(new THREE.TorusGeometry(.42, .045, 6, 20), IRN), .15, .42, s * .56), cyl(.07, .07, .1, 8, IRN, .15, .42, s * .56, PI / 2),
        box(.06, .6, .06, CR2, -.7, .3, s * .38), box(.95, .05, .05, CR2, -1.25, .68, s * .4, 0, 0, -.12));
      for (let k = 0; k < 3; k++) L.push(box(.8, .05, .035, IRN, .15, .42, s * .56, 0, 0, k * PI / 3)); }
    L.push(cyl(.035, .035, 1.2, 6, IRN, .15, .42, 0, PI / 2), mg(crateL()).applyMatrix4(T4.compose(V(.3, .655, 0), Q4.identity(), V(.85, .85, .85)))); G.cart = mg(L).translate(.42, 0, 0); }
  { const L = [rb(1.2, .06, .42, .03, SN, 0, .78, 0)];                                                    // sledge with logs
    for (const s of [-1, 1]) { L.push(box(1.9, .05, .06, TIE[1], 0, .05, s * .3), box(.42, .05, .06, TIE[1], 1.1, .16, s * .3, 0, 0, .6)); for (const x of [-.7, 0, .7]) L.push(box(.05, .24, .05, TIE[1], x, .19, s * .3)); }
    for (let i = 0; i < 4; i++) L.push(box(1.6, .035, .13, FW[0], 0, .33, -.24 + i * .16));
    L.push(logG(.11, 1.3, 0, 0, .46, -.15, 0, 0, PI / 2), logG(.11, 1.25, 1, .03, .46, .15, 0, 0, PI / 2), logG(.11, 1.2, 2, 0, .65, 0, 0, 0, PI / 2)); G.sled = mg(L); }
  { const g = new THREE.CylinderGeometry(1, 1.06, .14, 9, 1).toNonIndexed(), p = g.attributes.position;  // ice floe: irregular 9-gon, white top, blue side
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (Math.hypot(x, z) < .01) continue; const k = .76 + .34 * M.hash2(Math.round(Math.atan2(z, x) * 9 / (2 * PI)) + 20, 3.7); p.setXYZ(i, x * k, p.getY(i), z * k); }
    g.computeVertexNormals(); G.floe = tint(g, null, (q, i) => q.attributes.normal.getY(i) > .5 ? SN : ICE); }
  { const R = rng(15), L = [];                                                                            // reed clump: stems, cattail heads, leaves
    for (let i = 0; i < 9; i++) { const h = 1 + R() * .8, a = R() * PI * 2, d = Math.sqrt(R()) * .34, parts = [cyl(.014, .034, h, 5, REED[i % 2], 0, h / 2, 0)]; if (i % 2 === 0) parts.push(cyl(.06, .06, .26, 6, HEAD, 0, h - .2, 0));
      L.push(mg(parts).applyMatrix4(T4.compose(V(Math.cos(a) * d, -.08, Math.sin(a) * d), Q4.setFromEuler(E3.set((R() - .5) * .3, 0, (R() - .5) * .3)), ONE))); }
    for (let i = 0; i < 6; i++) { const a = R() * PI * 2; L.push(at(tint(new THREE.ConeGeometry(.045, .95, 4), REED[1]), Math.cos(a) * .2, .38, Math.sin(a) * .2, Math.sin(a) * .42, 0, -Math.cos(a) * .42)); }
    G.reeds = mg(L); }
  { const g = new THREE.CircleGeometry(1, 12); g.rotateX(-PI / 2); g.scale(.19, 1, .085); G.foot = g; const q = new THREE.PlaneGeometry(1, .1); q.rotateX(-PI / 2); G.groove = q; }
  return G; }
// drift / bank: bell (1 − t²)² with a leeward side, radius 1, height 1; the rim lies in the ground plane
function moundGeo(seed, lump) { const nr = 7, ns = 24, pos = [], uv = [], col = [], idx = [], R = rng(seed), ph = R() * 40, p1 = R() * 7, p2 = R() * 7, p3 = R() * 7;
  for (let j = 0; j <= nr; j++) for (let i = 0; i < ns; i++) { const t = Math.max(.015, j / nr), a = 2 * PI * i / ns, rr = (1 + .2 * Math.sin(2 * a + p1) + .13 * Math.sin(3 * a + p2) + .07 * Math.sin(5 * a + p3)) / 1.4, x = t * rr * Math.cos(a), z = t * rr * Math.sin(a), b = (1 - t * t) ** 2, y = b * (1 + lump * (fbm(x * 2.3 + ph, z * 2.3 + 1.7, 3) - .5) * 1.5);
    pos.push(x + .2 * b, y, z); uv.push(x * 2.2, z * 2.2); col.push(SN[0], SN[1], SN[2]); }
  for (let j = 0; j < nr; j++) for (let i = 0; i < ns; i++) { const a = j * ns + i, b = j * ns + (i + 1) % ns, c = a + ns, d = b + ns; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g; }

// ploughed bank: ridge along X (±1), cos² bell across (±1), lumps along its length, ends blend smoothly into the ground
function bermGeo(seed) { const nx = 16, nz = 8, pos = [], uv = [], col = [], idx = [], ph = rng(seed)() * 40, sm = t => t * t * (3 - 2 * t);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1, cb = (1 + Math.cos(PI * v)) / 2, tp = 1 - sm(clamp((Math.abs(u) - .4) / .6));
    pos.push(u, cb * tp * (.7 + .55 * fbm(u * 2.4 + ph, 1.3, 3)), v + .13 * Math.sin(u * 5 + ph) * cb); uv.push(u * 2.2, v * 2.2); col.push(SN[0], SN[1], SN[2]); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g; }

// named cameras (world coordinates [x, y, z, tx, ty, tz, fov]) of the dressed valley, with the valley light (alpine_valley setLight) and shadow window; first four = sheet views
export const VIEWS = [
  { name: 'campLane', light: 'day', u: .5, sh: 'camp', c: [-108, 3.4, 13, -111, 8.5, -30, 55] },
  { name: 'river', light: 'moon', sh: 'river', c: [-6, 17, 3, -68, -2, 44, 60], moon: [.78, .08] },
  { name: 'yard', light: 'day', u: .45, sh: 'yard', c: [-56, 2.4, 25.8, -112, 1.4, 27.6, 55] },
  { name: 'pass', light: 'day', u: .5, sh: 'pass', c: [150, 55, 50, 62, 8, -16, 50] },
];
export async function build(ctx, o = {}, VL0 = null) {
  // o = { W, V, k } or the legacy call build(ctx, W, VL): W = portal world, V = alpine_valley result, k = 1 dressing and snow detail on (default), 0 = the plain hook look
  const W = o.group && o.path ? o : o.W, VL = VL0 || o.V || o.VL, K = o.k ?? 1;
  if (!W || !VL) throw new Error('alpine_dress: pass { W: portal world, V: alpine_valley result }');
  const t0 = performance.now(), mode = ctx.Q?.get?.('dress') || '', group = new THREE.Group(); group.name = 'alpine_dress'; group.visible = false;
  const U = { k: { value: 0 } }, stats = { n: {} }, items = [];
  const api = { group, U, stats, items, cams: Object.fromEntries(VIEWS.map(v => [v.name, v.c])), force: null, set({ k = 0 } = {}) { const v = api.force ?? k; U.k.value = v; group.visible = v > 0 && mode !== 'snow'; } };
  if (mode === '0') return api;
  const mats = W.mats;
  if (mode !== 'props') for (const [m, p] of [[mats.ground, [1, 1, 1, 1]], [mats.far, [.8, .7, 1, .8]], [mats.snow, [.6, 1, 1, .6]], [mats.snowP, [.35, 1, 1, .4]]]) patchSnow(m, U, p);
  if (mode === 'snow') return api;
  ctx.scene.add(group);
  const gy = (x, z) => VL.groundY(x, z), WY = VL.river.y, HB = HOOK_BOX, A = { x0: -266, x1: 336, z0: -47, z1: 150 };
  const nrm = (x, z, e = .6) => V(gy(x - e, z) - gy(x + e, z), 2 * e, gy(x, z - e) - gy(x, z + e)).normalize();

  // ── what already stands in the world: 1 m grid from triangles above ground (occ), my solid items (mine), triangles near PASS (passT) ──
  const ox = A.x0 - 4, oz = A.z0 - 4, GX = A.x1 - A.x0 + 8, GZ = A.z1 - A.z0 + 8, occ = new Uint8Array(GX * GZ), mine = new Uint8Array(GX * GZ);
  const ci = (x, z) => { const i = Math.floor(x - ox), j = Math.floor(z - oz); return i < 0 || j < 0 || i >= GX || j >= GZ ? -1 : j * GX + i; };
  const hx2 = Math.ceil(GX / 2) + 1, hz2 = Math.ceil(GZ / 2) + 1, hg = new Float32Array(hx2 * hz2); for (let j = 0; j < hz2; j++) for (let i = 0; i < hx2; i++) hg[j * hx2 + i] = gy(ox + i * 2 + 1, oz + j * 2 + 1);
  const hAt = (x, z) => hg[clamp(Math.floor((z - oz) / 2), 0, hz2 - 1) * hx2 + clamp(Math.floor((x - ox) / 2), 0, hx2 - 1)];
  const markBox = (g, ax, az, bx, bz, v = 2) => { const i0 = Math.max(0, Math.floor(ax - ox)), i1 = Math.min(GX - 1, Math.floor(bx - ox)), j0 = Math.max(0, Math.floor(az - oz)), j1 = Math.min(GZ - 1, Math.floor(bz - oz));
    if (i0 <= i1) for (let j = j0; j <= j1; j++) for (let i = j * GX + i0, e = j * GX + i1; i <= e; i++) if (g[i] < v) g[i] = v; };
  const PS = VL.pass?.station, passT = [], bstat = [], bgeo = [];
  { const roots = [W.group, VL.group, ctx.scene.children.find(c => c.name === 'alpine_massif')].filter(Boolean), skip = new Set([mats.ground, mats.far]), bb = new THREE.Box3(), m4 = new THREE.Matrix4(), tv = new Float64Array(9);
    for (const r of roots) { r.updateWorldMatrix(true, true); r.traverse(o => { const g = o.geometry; if (!o.isMesh || o.isSkinnedMesh || !g?.attributes?.position) return;
      if (o.isInstancedMesh) { if (o.material === mats.tie || o.material === mats.snowP) return; if (!g.boundingSphere) g.computeBoundingSphere(); const gr = g.boundingSphere.radius, isB = o.material === mats.boulder, isT = o.material === mats.tree; if (isB) bgeo.push(g);
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); const e = m4.elements, s = Math.hypot(e[0], e[1], e[2]), x = e[12], y = e[13], z = e[14];
          if (s < .01 || x < ox || x > ox + GX || z < oz || z > oz + GZ) continue; const r2 = clamp(gr * s, .3, isT ? 1.6 : 2.4); if (y + gr * s < hAt(x, z) + .3) continue; markBox(occ, x - r2, z - r2, x + r2, z + r2, isT ? 1 : 2); if (isB && bstat.length < 400) bstat.push([s, (y - gy(x, z)) / s]); } return; }
      if (skip.has(o.material) || o.material?.transparent) return; if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); if (bb.max.x < ox || bb.min.x > ox + GX || bb.max.z < oz || bb.min.z > oz + GZ) return;
      const pa = g.attributes.position, ar = pa.isInterleavedBufferAttribute || pa.itemSize !== 3 ? null : pa.array, ix = g.index?.array, e = o.matrixWorld.elements, n = ix ? ix.length : pa.count;
      for (let t = 0; t + 2 < n; t += 3) { let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9, ym = -1e9;
        for (let k = 0; k < 3; k++) { const i = ix ? ix[t + k] : t + k; let X, Y, Z; if (ar) { X = ar[i * 3]; Y = ar[i * 3 + 1]; Z = ar[i * 3 + 2]; } else { X = pa.getX(i); Y = pa.getY(i); Z = pa.getZ(i); }
          const wx = e[0] * X + e[4] * Y + e[8] * Z + e[12], wy = e[1] * X + e[5] * Y + e[9] * Z + e[13], wz = e[2] * X + e[6] * Y + e[10] * Z + e[14]; tv[k * 3] = wx; tv[k * 3 + 1] = wy; tv[k * 3 + 2] = wz;
          if (wx < ax) ax = wx; if (wx > bx) bx = wx; if (wz < az) az = wz; if (wz > bz) bz = wz; if (wy > ym) ym = wy; }
        if (bx < ox || ax > ox + GX || bz < oz || az > oz + GZ || bx - ax > 26 || bz - az > 26) continue;
        if (PS && ym > PS.y - 1.5 && bx > PS.x - 12 && ax < PS.x + 12 && bz > PS.z - 12 && az < PS.z + 12) passT.push(...tv);
        if (ym < hAt((ax + bx) / 2, (az + bz) / 2) + .5 || ym < WY + .3) continue; markBox(occ, ax - .5, az - .5, bx + .5, bz + .5); } }); } }
  const surfTop = (x, z) => { let best = -1e9; for (let i = 0; i < passT.length; i += 9) { const x1 = passT[i] - x, z1 = passT[i + 2] - z, x2 = passT[i + 3] - x, z2 = passT[i + 5] - z, x3 = passT[i + 6] - x, z3 = passT[i + 8] - z, d = (x2 - x1) * (z3 - z1) - (x3 - x1) * (z2 - z1);
      if (Math.abs(d) < 1e-9) continue; const a = (x2 * z3 - x3 * z2) / d, b = (x3 * z1 - x1 * z3) / d, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue; const y = a * passT[i + 1] + b * passT[i + 4] + c * passT[i + 7]; if (y > best) best = y; } return best; };

  // ── track axes (all visible pieces of the network, 0.7 m step) and exclusions ──
  const TP = [], TH = new Map(), tk = (i, j) => (i + 512) * 4096 + (j + 512), pieces = VL.net?.pieces || [];
  for (const p of pieces) { if (p.hidden || typeof p.fn !== 'function') continue; const n = Math.max(1, Math.ceil((p.s1 - p.s0) / .7));
    for (let i = 0; i <= n; i++) { let q; try { q = p.fn(p.s0 + (p.s1 - p.s0) * i / n); } catch (e) { continue; } if (!q?.p || q.p.x < A.x0 - 8 || q.p.x > A.x1 + 8 || q.p.z < A.z0 - 8 || q.p.z > A.z1 + 8) continue;
      const k = tk(Math.floor(q.p.x / 4), Math.floor(q.p.z / 4)); if (!TH.has(k)) TH.set(k, []); TH.get(k).push(TP.length); TP.push([q.p.x, q.p.z, q.dir?.x ?? 1, q.dir?.z ?? 0, q.p.y, p.id]); } }
  const trackD = (x, z) => { let m = 99; const a = Math.floor(x / 4), b = Math.floor(z / 4); for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const L = TH.get(tk(i, j)); if (L) for (const t of L) { const d = Math.hypot(TP[t][0] - x, TP[t][1] - z); if (d < m) m = d; } } return m; };
  const TMIN = TRACK_MIN + .06, FA = VL.wreck?.fly?.p, FB = VL.wreck?.p;
  const segD = (x, z) => { if (!FA || !FB) return 99; const dx = FB.x - FA.x, dz = FB.z - FA.z, u = clamp(((x - FA.x) * dx + (z - FA.z) * dz) / (dx * dx + dz * dz), 0, 1.15); return Math.hypot(x - FA.x - dx * u, z - FA.z - dz * u); };
  const inBox = (x, z, m = .05) => (x > HB.x0 - m && x < HB.x1 + m && z > HB.z0 - m && z < HB.z1 + m) || CLEAR_BOX.some(b => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m);
  // o: water (ice floe: on water only) · reed (only just above the water surface) · soft (may lie next to my items) · noOcc
  const rej = stats.rej = {}, no = k => { rej[k] = (rej[k] || 0) + 1; return false; };
  const free = (x, z, o = NO) => { if (x < A.x0 || x > A.x1 || z < A.z0 || z > A.z1 || inBox(x, z)) return no('box');
    for (const c of CLEAR) if (Math.hypot(x - c[0], z - c[1]) < c[2] + .05) return no('clear');
    if (segD(x, z) < 5) return no('fly'); if (trackD(x, z) < TMIN) return no('track');
    const h = gy(x, z); if (o.water ? h > WY - .3 : o.reed ? (h < WY + .05 || h > WY + .6) : h < WY + .45) return no('water');
    const c = ci(x, z); if (c < 0 || occ[c] > (o.trees ? 1 : 0)) return no(occ[c] === 1 ? 'tree' : 'solid'); return o.soft || !mine[c] || no('mine'); };
  const rect = (x, z, yaw, hx, hz) => { const c = Math.cos(yaw), s = Math.sin(yaw), nx = Math.max(1, Math.ceil(hx * 2 / 1.1)), nz = Math.max(1, Math.ceil(hz * 2 / 1.1)), P = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const lx = -hx + 2 * hx * i / nx, lz = -hz + 2 * hz * j / nz; P.push([x + lx * c + lz * s, z - lx * s + lz * c]); } return P; };

  // ── types and placement ──
  const G = geos(), INST = {}, def = (t, geo, mat, cast = true) => { INST[t] = { geo, mat, cast, L: [] }; };
  const matV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, metalness: 0, envMapIntensity: .9 });
  const matM = patchSnow(mats.ground.clone(), U, [1, 1, 1, 1]);
  const matD = new THREE.MeshStandardMaterial({ color: '#b9c6dc', roughness: 1, metalness: 0, envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (const t of ['sleepers', 'rails', 'pole', 'fence', 'woodpile', 'barrel', 'crate', 'crates3', 'cart', 'sled', 'floe', 'reeds']) def(t, G[t], matV);
  def('foot', G.foot, matD, false); def('groove', G.groove, matD, false); def('mound0', moundGeo(31, .18), matM, false); def('mound1', moundGeo(32, .4), matM, false); def('mound2', moundGeo(33, .28), matM, false); def('berm0', bermGeo(41), matM, false); def('berm1', bermGeo(42), matM, false);
  if (!bgeo.length) { const g = new THREE.IcosahedronGeometry(1.2, 1); bgeo.push(tint(g, null, (q, i) => q.attributes.normal.getY(i) > .45 ? SN : C3('#7b7f88'))); }
  bgeo.slice(0, 3).forEach((g, i) => def('rock' + i, g, mats.boulder)); const NR = Math.min(3, bgeo.length);
  const med = a => a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : null, bS = med(bstat.map(b => b[0])) ?? 1, bY = med(bstat.map(b => b[1])) ?? .3;
  const put = (t, x, y, z, yaw = 0, sx = 1, sy = sx, zParam = sx, n = null) => { const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw); if (n) q.premultiply(new THREE.Quaternion().setFromUnitVectors(UP, n));
    INST[t].L.push(new THREE.Matrix4().compose(V(x, y, z), q, V(sx, sy, zParam))); stats.n[t] = (stats.n[t] || 0) + 1; };
  const place = (t, x, z, yaw, hx, hz, o = NO) => { const P = rect(x, z, yaw, hx, hz); let lo = 1e9, hi = -1e9;
    for (const p of P) { if (!free(p[0], p[1], o)) return null; const h = gy(p[0], p[1]); if (h < lo) lo = h; if (h > hi) hi = h; }
    if (hi - lo > (o.tilt ?? .4)) return null; const y = lo - (o.sink ?? .02), s = o.s ?? 1; put(t, x, y, z, yaw, s);
    for (const p of P) markBox(mine, p[0] - .6, p[1] - .6, p[0] + .6, p[1] + .6); items.push([t, x, z, Math.hypot(hx, hz), y, P]); return { x, y, z, yaw }; };
  const tryNear = (R, t, x, z, yaw, hx, hz, o = NO, n = 10, sp = 3) => { for (let i = 0; i < n; i++) { const r = place(t, x + (i ? (R() - .5) * sp * 2 : 0), z + (i ? (R() - .5) * sp : 0), yaw + (R() - .5) * .16, hx, hz, o); if (r) return r; } return null; };
  const barrels = (R, x, z, k, o = NO) => { if (!rect(x + .25, z + .3, 0, .85, .8).every(p => free(p[0], p[1], o))) return 0; let n = 0;
    for (const [dx, dz] of [[0, 0], [.76, .08], [.3, .72], [-.42, .6]].slice(0, k)) if (place('barrel', x + dx, z + dz, R() * 6, .3, .3, { ...o, soft: true, tilt: .5 })) n++; return n; };

  // ── telegraph: poles every 27 m, 6 m from the track axis, 4 sagging wires ──
  const lineRt = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L; return { L, at: d => ({ x: x0 + dx * d, z: z0 + dz * d, dx, dz }) }; };
  const pieceRt = (id, off, sA, sB) => { const p = pieces.find(q => q.id === id); if (!p || !(sB > sA)) return null; return { L: sB - sA, at: d => { const q = p.fn(sA + d), l = Math.hypot(q.dir.x, q.dir.z) || 1, dx = q.dir.x / l, dz = q.dir.z / l; return { x: q.p.x - dz * off, z: q.p.z + dx * off, dx, dz }; } }; };
  const sBr = VL.oldLine?.sBridge?.[0] ?? 150, chains = [], wp = [];
  for (const rt of [lineRt(48.5, 10, 335, 10), lineRt(-6, 62.5, -6, 148), lineRt(-136, 17.5, -262, 17.5), pieceRt('T5', 6, 3, sBr - 8)]) { if (!rt) continue; let ch = [];
    for (let d = 0; d <= rt.L + .01; d += 27) { let r = null; for (const sh of [0, 4, -4, 8, -8]) { const dd = d + sh; if (dd < 0 || dd > rt.L) continue; const q = rt.at(dd); r = place('pole', q.x, q.z, Math.atan2(-q.dx, -q.dz), .3, .3, { tilt: 1.2 }); if (r) { r.it = items[items.length - 1]; r.m = INST.pole.L[INST.pole.L.length - 1]; break; } }
      if (r) ch.push(r); else { if (ch.length > 1) chains.push(ch); ch = []; } } if (ch.length > 1) chains.push(ch); }
  const wire = (a, b) => { const n = 8, r = .022, L = Math.hypot(b[0] - a[0], b[2] - a[2]), sag = .3 + L * .013, sx = -(b[2] - a[2]) / L * r, zParam = (b[0] - a[0]) / L * r, off = [[sx, 0, zParam], [0, r, 0], [-sx, 0, -zParam], [0, -r, 0]]; let P0 = null;
    for (let i = 0; i <= n; i++) { const u = i / n, P = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)];
      if (P0) for (let k = 0; k < 4; k++) { const o0 = off[k], o1 = off[(k + 1) % 4], q = (p, o) => [p[0] + o[0], p[1] + o[1], p[2] + o[2]], a0 = q(P0, o0), a1 = q(P0, o1), b1 = q(P, o1), b0 = q(P, o0); wp.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0); } P0 = P; } };
  let spans = 0; for (const ch of chains) for (let i = 0; i + 1 < ch.length; i++) { const a = ch[i], b = ch[i + 1]; let ok = true;
    for (let u = .1; u < 1; u += .1) { const x = lerp(a.x, b.x, u), z = lerp(a.z, b.z, u); if (inBox(x, z, 1) || trackD(x, z) < TMIN || segD(x, z) < 5) ok = false; } if (!ok) continue; spans++; a.w = b.w = true;
    for (const [lx, ly] of [[-.82, 6.96], [.82, 6.96], [-.62, 6.41], [.62, 6.41]]) { const w = p => [p.x + lx * Math.cos(p.yaw) + .11 * Math.sin(p.yaw), p.y + ly, p.z - lx * Math.sin(p.yaw) + .11 * Math.cos(p.yaw)]; wire(w(a), w(b)); } }
  for (const ch of chains) for (const q of ch) if (!q.w) { INST.pole.L.splice(INST.pole.L.indexOf(q.m), 1); items.splice(items.indexOf(q.it), 1); stats.n.pole--; }   // a pole without a wire (the wire would cross the track) is not built
  stats.spans = spans;

  // ── snow fences in rows ──
  const fences = [];
  { const R = rng(7402); for (const [x0, z0, x1, z1] of [[52, 28.6, 82, 27.6], [90, 30.2, 122, 29], [-37, 64, -11, 66.2], [11, 70.5, 41, 68.6], [-172, 11.4, -127, 12.2], [-96, 10.8, -66, 10.2], [-204, 76.4, -158, 77.2], [130, 30, 170, 31.5], [60, 86, 96, 84.5]]) {
      const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, yaw = Math.atan2(-dz, dx);
      for (let d = 2.1; d < L - 2; d += 4.25) { if (R() < .08) continue; const r = place('fence', x0 + dx * d, z0 + dz * d, yaw + (R() - .5) * .06, 2, .65, { tilt: .5 }); if (r) fences.push(r); } } }

  // ── sleeper and rail stacks along the tracks ──
  { const R = rng(7403);
    for (const [x, z, yaw] of [[62, 9.6, 0], [99, 9.8, .1], [116, 23.6, 0], [-66, 18.4, 0], [-93, 19.3, .05], [-128, 19.5, 0], [-181, 19.4, 0], [7.6, 72.5, 0], [8.2, 111, .1], [-150, 79.6, 0], [-216, 79.4, 0], [150, 9.4, 0], [-232, 37.6, 0]]) tryNear(R, 'sleepers', x, z, yaw, 1.35, 1.35);
    for (const [x, z, yaw] of [[80, 9.4, 0], [-80, 18.9, 0], [-152, 19.4, 0], [9.2, 90, PI / 2], [-188, 90.6, 0], [-205, 37.4, 0], [108, 9.6, 0]]) tryNear(R, 'rails', x, z, yaw, 4.6, .55, NO, 10, 2); }

  // ── yard: crates, barrels, handcart (north of the track at z = 23.5 and south of z = 32.5) ──
  { const R = rng(7404); let n = 0, carts = 0;
    for (let i = 0; i < 260 && n < 34; i++) { const zone = R() < .62 ? [-104, 17.2, -58, 20.4] : R() < .5 ? [-102, 35.5, -58, 37.6] : [-150, 17.4, -104, 20.2], x = lerp(zone[0], zone[2], R()), z = lerp(zone[1], zone[3], R()), k = R();
      if (k < .28) n += place('crates3', x, z, R() * PI, 1.1, .55) ? 1 : 0; else if (k < .5) n += place('crate', x, z, R() * PI, .5, .4) ? 1 : 0;
      else if (k < .9) n += barrels(R, x, z, 2 + Math.floor(R() * 3)) ? 1 : 0; else if (carts < 2 && place('cart', x, z, (R() - .5) * .7, 1.4, .65)) { carts++; n++; } } }

  // ── camp: firewood and barrels between the log cabins, sledge, sledge tracks, footprints ──
  const lane = VL.camp?.lane, LX = lane ? lane(0).x : -110, LZ0 = lane ? lane(0).z : 4, LZ1 = lane ? lane(1).z : -40;
  const trail = (R, pts, o = NO) => { let side = 1, carry = 0; for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, yaw = Math.atan2(-dz, dx);
      for (let d = carry; d < L; d += .62) { side = -side; const x = x0 + dx * d - dz * side * .17 + (R() - .5) * .06, z = z0 + dz * d + dx * side * .17 + (R() - .5) * .06; carry = d + .62 - L;
        if (free(x, z, { soft: true, ...o })) { put('foot', x, gy(x, z) + .03, z, yaw + side * .12 + (R() - .5) * .2, 1, 1, 1, nrm(x, z, .3)); items.push(['foot', x, z, .2, gy(x, z) + .03, null]); } } } };
  if (lane) { const R = rng(7405), cab = VL.camp.cabins || [], sledZ = lerp(LZ0, LZ1, .3), sx = LX + 3.1;
    for (const c of cab) { const sd = Math.sign(c.p.x - LX) || 1; if (Math.abs(c.p.x - LX) > 14) continue;
      for (const dz of [6.1, -6.1]) { const z = c.p.z + dz; if (z > LZ0 + 1 || z < LZ1 - 3) continue; if (R() < .6) tryNear(R, 'woodpile', LX + sd * 6.3, z, 0, 1.1, .5, { tilt: .5 }, 6, 1.2); barrels(R, LX + sd * (4.7 + R() * .5), z + (R() - .5) * 2, 1 + Math.floor(R() * 2.4)); } }
    let sled = false; for (const [so, zSecondLocal] of [[0, 0], [-.5, 0], [0, 4], [-.5, 4], [0, -5], [-.6, 8], [-5.6, 0], [-5.6, 5]]) { const x = sx + so, z = sledZ + zSecondLocal, sp = rect(x, z, PI / 2 + .12, 1.2, .42); if (sled || !sp.every(p => free(p[0], p[1]))) continue; sled = true;
      put('sled', x, gy(x, z) - .02, z, PI / 2 + .12, 1, 1, 1, nrm(x, z)); for (const p of sp) markBox(mine, p[0] - .6, p[1] - .6, p[0] + .6, p[1] + .6); items.push(['sled', x, z, 1.3, gy(x, z) - .02, sp]); }
    for (const s of [-.3, .3]) for (let z = LZ0 + 6; z > sledZ + 1.6; z -= 1) { const x = sx + s - .12 * (z - sledZ) + .25 * Math.sin(z * .4), x2 = sx + s - .12 * (z - 1 - sledZ) + .25 * Math.sin((z - 1) * .4), xm = (x + x2) / 2, zm = z - .5;
      if (free(xm, zm, { soft: true })) { put('groove', xm, gy(xm, zm) + .03, zm, Math.atan2(1, x2 - x), Math.hypot(x2 - x, 1) + .04, 1, 1, nrm(xm, zm, .3)); items.push(['groove', xm, zm, .5, gy(xm, zm) + .03, null]); } }
    const wob = (x, f, ph) => { const P = []; for (let z = LZ0 + 2; z >= LZ1; z -= 3) P.push([x + .8 * Math.sin(z * f + ph), z]); return P; };
    trail(R, wob(LX + .9, .33, 0)); trail(R, wob(LX - 1.5, .27, 2)); trail(R, wob(LX - .2, .21, 4));
    for (const c of cab) { const sd = Math.sign(c.p.x - LX) || 1; if (Math.abs(c.p.x - LX) < 14) trail(R, [[c.p.x - sd * 3.2, c.p.z + (R() - .5)], [LX + sd * 1.2, c.p.z - 1.2 + R() * 2], [LX - sd * (1 + R() * 2), c.p.z - 3 + R() * 2]]); }
    trail(R, [[LX + .5, LZ0 + 2], [LX + 5, 12], [-97, 18.7], [-78, 19]]); trail(R, [[LX - 1, LZ0 + 2], [LX - 8, 12.5], [-134, 18.8], [-160, 19.2]]); trail(R, [[-78, 19.3], [-97, 19.1], [-126, 19.6]]); }

  // ── PASS ledge: crates and barrels on the platform by the station (height from world triangles) ──
  if (PS && passT.length) { let n = 0; const types = [['crates3', 1.1, .55], ['barrel', .3, .3], ['crate', .5, .4], ['barrel', .3, .3], ['barrel', .3, .3], ['crate', .5, .4]], R = rng(7406);
    for (const rad of [3.4, 4.6, 5.8, 7]) for (let i = 0; i < 14 && types.length; i++) { const a = i * 2 * PI / 14 + rad, x = PS.x + Math.cos(a) * rad, z = PS.z + Math.sin(a) * rad, yaw = R() * PI;
      for (let k = 0; k < types.length; k++) { const [t, hx, hz] = types[k], P = rect(x, z, yaw, hx + .2, hz + .2); let lo = 1e9, hi = -1e9;
        for (const p of P) { const y = inBox(p[0], p[1]) || trackD(p[0], p[1]) < TMIN + .3 || mine[ci(p[0], p[1])] ? -1e9 : surfTop(p[0], p[1]); if (y < lo) lo = y; if (y > hi) hi = y; }
        if (lo < PS.y - .3 || hi > PS.y + .6 || hi - lo > .16) continue; put(t, x, lo - .01, z, yaw); for (const p of P) markBox(mine, p[0] - .6, p[1] - .6, p[0] + .6, p[1] + .6); items.push([t, x, z, Math.hypot(hx, hz), lo - .01, null]); types.splice(k, 1); n++; break; } }
    stats.pass = n; }

  // ── boulders: half buried in snow (open ground) and on the river banks ──
  const RV = VL.river, bankZ = (x, sd, lv = .75) => { let a = RV.zAt(x) + sd * (RV.halfWidth(x) - 1), b = a + sd * 9; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (gy(x, m) < WY + lv) a = m; else b = m; } return b; };
  { const R = rng(7407); let n = 0;
    for (let i = 0; i < 1500 && n < 90; i++) { const x = lerp(A.x0, A.x1, R()), z = lerp(A.z0, 104, R()), s = .42 + R() * R() * .95, r = 1.15 * s; if (fbm(x * .025 + 3, z * .025, 2) < .52) continue;
      if (!rect(x, z, 0, r, r).every(p => free(p[0], p[1]))) continue; put('rock' + (i % NR), x, gy(x, z) + (bY - .22) * s, z, R() * 6.28, s); markBox(mine, x - r, z - r, x + r, z + r); items.push(['rock', x, z, r, gy(x, z), null]); n++; }
    for (let i = 0; i < 400 && n < 150; i++) { const x = lerp(A.x0, 140, R()), sd = R() < .5 ? -1 : 1, z = bankZ(x, sd) + sd * (R() * 1.6), s = .28 + R() * .5, r = 1.1 * s;
      if (!rect(x, z, 0, r, r).every(p => free(p[0], p[1]))) continue; put('rock' + (i % NR), x, gy(x, z) + (bY - .25) * s, z, R() * 6.28, s); markBox(mine, x - r, z - r, x + r, z + r); items.push(['rock', x, z, r, gy(x, z), null]); n++; } }

  // ── river: reeds just above the water surface, ice floes on the water ──
  { const R = rng(7408); let n = 0;
    for (let i = 0; i < 700 && n < 130; i++) { const x = lerp(A.x0, 140, R()), sd = R() < .5 ? -1 : 1; if (fbm(x * .06 + sd * 9, 2.2, 2) < .47) continue; const z = bankZ(x, sd, .3) + (R() - .5) * .24;
      if (!free(x, z, { reed: true })) continue; const s = .8 + R() * .5; put('reeds', x, gy(x, z), z, R() * 6.28, s, s * (.85 + R() * .4), s); items.push(['reeds', x, z, .45, gy(x, z), null]); n++; }
    n = 0; for (let i = 0; i < 900 && n < 80; i++) { const x = lerp(A.x0, 140, R()), hw = RV.halfWidth(x), z = RV.zAt(x) + (R() - .5) * 2 * (hw - 1), s = .7 + R() * R() * 1.9;
      if (!rect(x, z, 0, s * 1.05, s * 1.05).every(p => free(p[0], p[1], { water: true }))) continue; put('floe', x, WY + .015, z, R() * 6.28, s, 1 + R() * .5, s * (.75 + R() * .4)); markBox(mine, x - s, z - s, x + s, z + s); items.push(['floe', x, z, s, WY, null]); n++; } }

  // ── ploughed banks along the tracks (centre 4.4–4.9 m from the axis, half width 1.25 → inner edge ≥ 3.1 m) ──
  const mound = (R, x, z, yaw, sx, sy, zParam, o = NO) => { const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [lx, lz] of [[0, 0], [sx * .62, 0], [-sx * .62, 0], [0, zParam * .62], [0, -zParam * .62]]) { const px = x + lx * c + lz * s, pz = z - lx * s + lz * c; if (!free(px, pz, { trees: true, ...o })) return false; }
    for (const [lx, lz] of [[sx, 0], [-sx, 0], [0, zParam], [0, -zParam], [sx * .7, zParam * .7], [-sx * .7, zParam * .7], [sx * .7, -zParam * .7], [-sx * .7, -zParam * .7]]) { const px = x + lx * c + lz * s, pz = z - lx * s + lz * c; if (trackD(px, pz) < TMIN || inBox(px, pz) || gy(px, pz) < WY + .3) return false; }
    const n = nrm(x, z, Math.max(.6, zParam * .7)); if (n.y < .93) return false; put(o.berm ? 'berm' + Math.floor(R() * 2) : 'mound' + Math.floor(R() * 3), x, gy(x, z) - .06, z, yaw, sx, sy, zParam, n); items.push(['mound', x, z, Math.max(sx, zParam), gy(x, z) - .06, null]); return true; };
  { const R = rng(7409); let last = -9;
    for (let i = 0; i < TP.length; i++) { const [x, z, dx, dz, y, id] = TP[i]; if (i - last < 7 || y - gy(x, z) > .9) continue; last = i; const l = Math.hypot(dx, dz) || 1;
      for (const sd of [-1, 1]) { if (R() < .22) continue; const off = 4.4 + R() * .5, yaw = Math.atan2(-dz, dx) + (R() - .5) * .1; mound(R, x - dz / l * off * sd, z + dx / l * off * sd, yaw, 3.6 + R() * 2, .5 + R() * .4, 1.12 + R() * .13, { berm: true }); } } stats.berms = items.filter(i => i[0] === 'mound').length; }
  // ── snowdrifts: behind the fences and scattered in the open (stretched downwind like the shader relief) ──
  { const R = rng(7410), WIND = -.28; for (const f of fences) if (R() < .7) mound(R, f.x + Math.sin(f.yaw) * 1.5, f.z + Math.cos(f.yaw) * 1.5, f.yaw, 2.3, .34 + R() * .22, 1.25, { soft: true });
    let n = 0; for (let i = 0; i < 2600 && n < 330; i++) { const x = lerp(A.x0, A.x1, R()), z = lerp(A.z0, 106, R()), sx = 2.4 + R() * R() * 4.6, zParam = sx * (.4 + R() * .22); if (fbm(x * .03 + 7, z * .05, 2) < .43) continue;
      if (mound(R, x, z, WIND + (R() - .5) * .5, sx, .22 + sx * .06 + R() * .16, zParam)) n++; } stats.drifts = items.filter(i => i[0] === 'mound').length - stats.berms; }

  // ── meshes ──
  let tris = 0; for (const t in INST) { const d = INST[t]; if (!d.L.length) continue; const im = new THREE.InstancedMesh(d.geo, d.mat, d.L.length); d.L.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true;
    im.castShadow = d.cast; im.receiveShadow = true; im.name = 'dress:' + t; group.add(im); tris += (d.geo.index ? d.geo.index.count : d.geo.attributes.position.count) / 3 * d.L.length; }
  if (wp.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#17191e', roughness: .55, metalness: .3, side: THREE.DoubleSide })); m.name = 'dress:wires'; m.castShadow = false; group.add(m); tris += wp.length / 9; }
  // ── rule check (numbers into stats) ──
  api.check = () => { let minT = 99, box = 0, clr = 0, wet = 0, fly = 0; for (const [t, x, z, r, y, P] of items) { const pts = P || [[x, z]];
      for (const p of pts) { const d = trackD(p[0], p[1]); if (d < minT) minT = d; if (inBox(p[0], p[1], 0)) box++; if (CLEAR.some(c => Math.hypot(p[0] - c[0], p[1] - c[1]) < c[2])) clr++; if (segD(p[0], p[1]) < 5) fly++; if (t !== 'floe' && t !== 'reeds' && gy(p[0], p[1]) < WY + .3 && !(P === null && y > 6)) wet++; } }
    return { items: items.length, minTrack: +minT.toFixed(2), inBox: box, inClear: clr, inFly: fly, inWater: wet }; };
  Object.assign(stats, { total: items.length, tris: Math.round(tris), draws: group.children.length, trackPts: TP.length, occ: occ.reduce((a, b) => a + b, 0), passTris: passT.length / 9, boulderRef: [+bS.toFixed(2), +bY.toFixed(2), bstat.length], chains: chains.map(c => c.length), check: api.check(), ms: Math.round(performance.now() - t0) });
  api.dbg = { occ, mine, GX, GZ, ox, oz, TP, surfTop, trackD, free, PS };
  api.set({ k: K }); return api; }

export async function demo(ctx) { return (await import('./alpine_dress_demo.js')).demo(ctx); }
