// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/polder_ground.js: GROUND AND PLANTS of the flooded polder (map: sets/polder_map.js). Part of sets/polder_world.js; can be built alone.
// build(ctx, o) adds to the scene:
//   1. TERRAIN: one uneven grid from PM.height, from the action area (cells 0.125-0.3 m) to the horizon (cells grow with distance), so there are no seams between levels of detail;
//      the fragment shader colours it by PM.zones (soil under the grass, meadow, far field patches, footpath, roads, the mound yard, the ridged cabbage field, mud, canal bed);
//   2. GRASS: instanced blades in tufts on 16 m tiles (wind, translucency against the sun, real shadows near the action), density and blade width by distance from the
//      focus paths; the same system draws reeds, sedge, bulrushes and meadow flowers (daisies, buttercups, poppies);
//   3. CABBAGES: 3D heads in rows along X + heads floating in front of the sluice (they drift away from it with time);
//   4. UNDER WATER: everything below the water level darkens and turns blue-green with depth; a narrow wet band just above the waterline.
// Units: metres, map coordinates (see polder_map.js). Everything is a pure function of the time t.
// Options: origin [x, y, z] (default [0, 0, 0] = map coordinates), shared (PM.shared of the world; built here if missing), flood 0-1 (if no shared),
//   focus: polylines [[x, z], …] where cameras work (dense, real-shadowed grass; default the sluice, the field and the dry road of the episode),
//   clear: [[x, z, r], …] spots kept free of cabbages (for example the hooves of an animal standing in the field).
// Returns { group, stats, set({ flood, level }), update(t) }. Light state 'polder'. Example: const g = await build(ctx, { shared: S }); g.update(t);
import * as THREE from 'three';
import * as PM from './polder_map.js';
import { rng, fbm, per, sst, lerp, clamp, canvasTex, heightTex } from '../core/util.js';

const f4 = v => (+v).toFixed(4);
const V3 = hex => { const c = new THREE.Color(hex); return `vec3(${f4(c.r)}, ${f4(c.g)}, ${f4(c.b)})`; };   // sRGB hex → linear GLSL literal

// focus paths (plan of the camera paths): the distance from them drives the density and width of the blades and the ground colour blend
export const FOCUS = [[[-14.0, 8.2], [3.0, 7.6], [0.4, 4.6], [-0.4, 2.6]], [[112, 19], [154, 19]]];
function segsOf(paths) { const s = []; for (const p of paths) for (let i = 0; i < p.length - 1; i++) s.push([p[i], p[i + 1]]); return s; }
function focusD(segs) {
  return (x, z) => { let m = 1e9;
    for (const [[ax, az], [bx, bz]] of segs) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
    return m; };
}

// ── shared: uniforms, noise, GLSL (water, wind, distance from the focus) ───────────────────────────────────────────────
function makeShared(ctx, SH, segs) {
  // seamless noise texture: R, G medium patches, B fine, A coarse
  const n = 256, d = new Uint8Array(n * n * 4), fs = [per((x, y) => fbm(x + 1.7, y + 9.2, 4), 4), per((x, y) => fbm(x + 31.4, y + 4.1, 4), 4), per((x, y) => fbm(x + 5.5, y + 77.7, 3), 8), per((x, y) => fbm(x + 61.2, y + 23.9, 4), 3)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) d[(y * n + x) * 4 + c] = Math.max(0, Math.min(255, ((fs[c](x / n, y / n) - .47) * 2.0 + .5) * 255));
  const noise = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.anisotropy = 8; noise.needsUpdate = true;
  const u = { uWaterY: SH.uLevel, uOrg: SH.uOrg, uTime: ctx.U.time, uSun: ctx.U.sunDir, uNoise: { value: noise } };
  const UW = V3('#134650');                                              // colour of deep water (scattering)
  const segGL = segs.map(([a, b]) => `m = min(m, gSeg(p, vec2(${f4(a[0])}, ${f4(a[1])}), vec2(${f4(b[0])}, ${f4(b[1])})));`).join(' ');
  const glsl = /* glsl */`
uniform float uWaterY, uTime; uniform vec3 uSun, uOrg; uniform sampler2D uNoise;
${PM.glslWater()}
// water level at a point: the map rule + bands where the terrain still lies below the water but the rule has no water (toe of the dike and the sluice cut, canal bank at the dike)
float gWater(vec3 w){ vec3 q = w;
  if (q.z > -3.2 && q.z <= ${f4(PM.POLDER.zMin)}) q.z = ${f4(PM.POLDER.zMin + .02)};
  else if (q.z <= -7.4 && q.z >= ${f4(PM.CANAL.z1 + .6)}) q.z = ${f4(PM.CANAL.z1 + .58)};
  return waterLevel(q, uWaterY); }
// under water: absorption (red goes first) + a blue-green veil by depth; a narrow wet band just above the waterline
vec3 gUnder(vec3 c, vec3 wp){
  float d = gWater(wp) - wp.y, dd = max(d, 0.);
  c *= mix(1., .66, smoothstep(-.075, -.008, d));
  return c * exp(-dd * vec3(3.1, 1.2, 1.0)) + ${UW} * (1. - exp(-dd * 2.1));
}
float gSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float gHero(vec2 p){ float m = 1e9; ${segGL} return m; }
// wind: horizontal offset of the tip per 1 m of blade length; slow gust waves travelling with the wind + a small flutter (pure function of time)
vec2 gWind(vec2 p, float t){
  const vec2 wd = vec2(.936, .352);
  float ph = dot(p, wd), cr = dot(p, vec2(-wd.y, wd.x));
  float gust = .5 + .5 * sin(ph * .36 - t * 1.15 + sin(cr * .17 + t * .23) * 1.6); gust = gust * gust * (3. - 2. * gust);
  float fl = sin(ph * 2.3 - t * 3.9 + cr * 1.3) * .6 + sin(ph * 5.7 + cr * 4.1 - t * 6.7) * .4;
  return wd * (.04 + gust * .15 + fl * .028 * (.4 + gust)) + vec2(-wd.y, wd.x) * fl * .02;
}
`;
  return { u, glsl, noise };
}

// ridges of the cabbage rows (along X) and the scour in front of the sluice: added to PM.height (shared by the terrain and the cabbages)
function makeRidge() {
  const FD = PM.FIELD, W = PM.WASH;
  const wash = (x, z) => (1 - sst(W.x, W.x + 1.2, Math.abs(x))) * sst(W.z + 1.2, W.z, z);
  const ridge = (x, z, field) => { const w = wash(x, z); return field * (.10 * (1 - .85 * w) * (.5 + .5 * Math.cos((z - FD.z0) * 2 * Math.PI / FD.row)) - .05 * w); };
  return { wash, ridge, top: (x, z, field) => field * (.10 * (1 - .85 * wash(x, z)) - .05 * wash(x, z)) };
}
// the dirt road on the dry land (PM.P.road): a band of earth that joins the cross road
const dryRoad = (x, z) => { const c = PM.P.road; return (1 - sst(1.3, 2.2, Math.abs(z - c.z + Math.sin(x * .045) * .7))) * sst(PM.CROSS.x + 1, PM.CROSS.x + 4, x) * sst(900, 520, x); };

// ── 1. TERRAIN ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function buildTerrain(S) {
  const N = PM.NOTCH, FD = PM.FIELD, RG = makeRidge(), road = dryRoad;
  // grid axes: step by position, forced lines on edges (sluice cut, field rows) so the edges come out clean
  const march = (a, b, step, marks) => {
    const out = [a], ms = marks.filter(m => m > a + 1e-6 && m < b - 1e-6).sort((p, q) => p - q); let x = a, mi = 0;
    while (x < b - 1e-6) { const s = step(x), next = mi < ms.length ? ms[mi] : b; let nx = x + s; if (nx > next - s * .35) { nx = next; if (mi < ms.length) mi++; } out.push(nx); x = nx; }
    return out;
  };
  const far = d => Math.min(95, .3 + .135 * d);
  const xs = march(-1200, 1600, x => x < -30 ? far(-30 - x) : x > 60 ? Math.min(far(x - 60), .5 + .135 * Math.max(0, Math.abs(x - 134) - 32)) : (Math.abs(Math.abs(x) - (N.x + .25)) < .42 ? .125 : .3), [-30, -N.x - .5, -N.x, 0, N.x, N.x + .5, FD.x0, FD.x1, 60]);
  const ditch2 = PM.DITCHES.alongX[1], rows = Array.from({ length: Math.floor((FD.z1 - FD.z0) / FD.row) + 1 }, (_, k) => FD.z0 + k * FD.row);
  const zs = march(-1200, 900, z => {
    if (z < -25) return Math.min(95, .45 + .135 * (-25 - z));
    if (z < -12) return .45;
    if (z > 45) { const d = Math.abs(z - ditch2); return Math.min(95, .3 + .135 * (z - 45), d < 1.9 ? .4 : .4 + .5 * (d - 1.9)); }
    if (z >= FD.z0 - 1e-6 && z < FD.z1) return FD.row / 4;
    if (z > N.z0 - .62 && z < N.z0 + .1) return .125;
    return .3;
  }, [-25, PM.CANAL.z0, -12, PM.CANAL.z1, -6.7, -3.3, N.z0 - .5, N.z0, N.z1, N.z1 + .4, ...rows, FD.z1, 45, ditch2 - 1.9, ditch2 + 1.9]);
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), za = new Float32Array(nx * nz * 4), zb = new Float32Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = j * nx + i, zn = PM.zones(x, z); let y = PM.height(x, z);
    let path = zn.path; if (z < PM.DIKE.z - PM.DIKE.half) path *= sst(-7.6, -6.7, z);          // the cross road does not continue across the canal (PM.height has no road there)
    path = Math.max(path, road(x, z));
    y += RG.ridge(x, z, zn.field);
    const low = sst(240, 520, Math.hypot(x - 10, z - 5));                                       // far under water: the bed sinks so it does not fight the water surface in the distance (depth precision)
    if (low > 0) { const wl = PM.waterLevelAt(x, z, PM.LEVEL_MAX); if (wl > -100 && y < wl - .12) y -= low * 6; }
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = x; uv[k * 2 + 1] = z;
    za[k * 4] = path; za[k * 4 + 1] = zn.field; za[k * 4 + 2] = zn.yard; za[k * 4 + 3] = zn.canal;
    zb[k * 4] = zn.notch; zb[k * 4 + 1] = zn.dry; zb[k * 4 + 2] = zn.onDike; zb[k * 4 + 3] = RG.wash(x, z);
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = e; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aZa', new THREE.BufferAttribute(za, 4)); g.setAttribute('aZb', new THREE.BufferAttribute(zb, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();

  // small flat pebbles of the roads (mask + tone), seamless
  const peb = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const R = rng(91);
    for (let i = 0; i < 150; i++) {
      const x = R() * w, y = R() * h, r = 6 + R() * 12, a = R() * 6.283, k = .55 + R() * .4, tone = 110 + R() * 145 | 0, m = 5 + (R() * 3 | 0), pts = [];
      for (let j = 0; j < m; j++) { const t = a + j / m * 6.283, rr = r * (.75 + R() * .35); pts.push([Math.cos(t) * rr, Math.sin(t) * rr * k]); }
      c.fillStyle = `rgb(255,${tone},0)`;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { c.beginPath(); pts.forEach(([px, py], j) => j ? c.lineTo(x + ox + px, y + oy + py) : c.moveTo(x + ox + px, y + oy + py)); c.closePath(); c.fill(); }
    }
  }, { repeat: true });
  const dirt = heightTex(256, per((x, y) => fbm(x + 3, y + 8, 4), 7), 1.6).normalMap; dirt.repeat.set(1 / 1.9, 1 / 1.9);

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, normalMap: dirt, normalScale: new THREE.Vector2(.55, .55) });
  mat.customProgramCacheKey = () => 'polder-terrain';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, S.u, { uPeb: { value: peb } });
    sh.vertexShader = 'attribute vec4 aZa, aZb; varying vec4 vZa, vZb; varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvZa = aZa; vZb = aZb; vGp = transformed;');
    sh.fragmentShader = 'varying vec4 vZa, vZb; varying vec3 vGp; uniform sampler2D uPeb;\n' + S.glsl + /* glsl */`
vec2 gH2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
// far field patches (fields seen from above): irregular plots, meadows, grain, ploughland, balks
vec3 gPatch(vec2 p){
  vec2 q = vec2(p.x * .93 + p.y * .37, p.y * .93 - p.x * .37) / vec2(64., 38.), ip = floor(q), fp = fract(q), id = vec2(0.); float d1 = 9., d2 = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + gH2(ip + g) * .62 + .19 - fp; float d = max(abs(r.x), abs(r.y)) * .7 + length(r) * .3;
    if (d < d1) { d2 = d1; d1 = d; id = ip + g; } else if (d < d2) { d2 = d; }
  }
  vec2 h = gH2(id + 3.7); float v = .86 + .28 * h.y; vec3 c = ${V3('#5f9a3c')} * v;
  if (h.x > .87) c = ${V3('#a89a58')} * (.92 + .16 * h.y); else if (h.x > .76) c = ${V3('#6d5a55')} * v; else if (h.x > .52) c = ${V3('#3f7a36')} * v; else if (h.x > .40) c = ${V3('#86b24a')} * v;
  return mix(mix(${V3('#2b5a2c')}, c, .35), c, smoothstep(.012, .05, d2 - d1));
}
vec3 gGround(vec3 wp, vec4 za, vec4 zb){
  vec2 p = wp.xz; vec4 n1 = texture2D(uNoise, p * .141), n2 = texture2D(uNoise, p * .0237 + .37), n3 = texture2D(uNoise, p * .93 + .11);
  float far = smoothstep(9., 50., gHero(p));
  vec3 soil = mix(${V3('#22381a')}, ${V3('#2f4020')}, smoothstep(.3, .7, n1.b)) * (.82 + .36 * n3.r);                 // soil under the grass (near: dark gaps between the tufts)
  vec3 mead = mix(${V3('#5c8f35')}, ${V3('#78a63f')}, smoothstep(.25, .75, n2.r)); mead = mix(mead, ${V3('#9aa448')}, smoothstep(.5, .85, n2.g) * .5) * (.9 + .2 * n1.r);   // meadow (farther: the colour continues the blades)
  vec3 c = mix(soil, mead, far);
  float pw = max(smoothstep(${f4(PM.DRY_X + 14)}, ${f4(PM.DRY_X + 60)}, p.x) * smoothstep(1.5, 9., p.y), smoothstep(${f4(PM.CANAL.z0 - 14)}, ${f4(PM.CANAL.z0 - 50)}, p.y));
  if (pw > .002) c = mix(c, gPatch(p) * (.92 + .16 * n1.r), pw);
  float dep = gWater(wp) - wp.y;
  c = mix(c, ${V3('#2b3320')} * (.8 + .4 * n1.g), smoothstep(-.02, .14, dep));                                         // flooded meadow: dark bed
  float ridge = .5 + .5 * cos((p.y - ${f4(FD.z0)}) * ${f4(2 * Math.PI / FD.row)});
  c = mix(c, mix(${V3('#4a3926')}, ${V3('#5e4a31')}, n3.g) * mix(.78, 1.1, ridge * (1. - zb.w)), smoothstep(.32, .62, za.y + (n1.g - .5) * .3));   // cabbage field: moist brown, lighter ridges
  vec3 dirt = mix(${V3('#86704a')}, ${V3('#9a835b')}, smoothstep(.3, .7, n1.a)) * (.9 + .2 * n3.b);
  float yw = smoothstep(.3, .62, za.z + (n1.r - .5) * .4), pt = smoothstep(.34, .6, za.x + (n3.r - .5) * .42);
  c = mix(c, mix(dirt, ${V3('#927d58')}, .6), yw);                                                                     // yard on the mound
  c = mix(c, dirt, pt);                                                                                                // footpath on the crest, roads
  vec4 pb = texture2D(uPeb, p / 2.3);
  c = mix(c, ${V3('#b9ab8c')} * (.7 + .5 * pb.g), max(pt, yw * .6) * pb.r * smoothstep(.3, .6, n1.b) * .9);            // flat pebbles
  c = mix(c, ${V3(PM.PAL.mud)} * (.8 + .3 * n3.a), smoothstep(.2, .55, zb.x + (n3.g - .5) * .3));                      // mud at the sluice
  c = mix(c, ${V3('#39382a')} * (.85 + .3 * n1.a), za.w);                                                              // canal bed
  c = mix(c, ${V3(PM.PAL.mud)} * .85, smoothstep(.13, .0, abs(dep + .03)) * .7);                                       // muddy band at the waterline
  return gUnder(c, wp);
}
` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = gGround(vGp, vZa, vZb);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.); reflectedLight.indirectSpecular = vec3(0.);');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'terrain'; mesh.receiveShadow = true; mesh.castShadow = true; mesh.frustumCulled = false;
  return { mesh, verts: nx * nz, RG, road };
}

// ── 2. GRASS, REEDS, FLOWERS: instanced blades ─────────────────────────────────────────────────────────────────────────
// A blade = a ribbon facing the camera along a circular arc (its length is kept when it bends). Instance: aA = root (x, y, z) + bend azimuth,
// aB = length, width, tilt at the root, curvature; aC = random, hue, brightness, kind (0 grass, 1 reed / sedge, 2 bulrush, 3 flower).
function bladeBase(seg) {
  const p = [], idx = [];
  for (let i = 0; i < seg; i++) { const s = Math.pow(i / seg, .85); p.push(-1, s, i, 1, s, i); }
  p.push(0, 1, seg);
  for (let i = 0; i < seg - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  idx.push((seg - 1) * 2, (seg - 1) * 2 + 1, seg * 2);
  return { position: new THREE.Float32BufferAttribute(p, 3), index: new THREE.BufferAttribute(new Uint16Array(idx), 1) };
}
const BLADE_VS = /* glsl */`
attribute vec4 aA, aB, aC;
float gTaper(float s){ return mix(.72, 1., smoothstep(0., .16, s)) * (1. - pow(s, 1.35)); }
vec3 gBlade(vec3 root, float phi, float len, float th0, float kap, float seed, float stiff, float s, out vec3 tang){
  vec2 dh = vec2(cos(phi), sin(phi)); float k = max(kap, .04), a = th0 + k * s;
  vec2 arc = vec2(cos(th0) - cos(a), sin(a) - sin(th0)) / k;
  vec3 p = root + len * vec3(dh.x * arc.x, arc.y, dh.y * arc.x);
  tang = vec3(dh.x * sin(a), cos(a), dh.y * sin(a));
  vec2 wv = gWind(root.xz, uTime + seed * 1.7) * stiff, wd = wv * len * s * s;
  p.xz += wd; p.y -= dot(wd, wd) / max(len * s, .05) * .5;
  tang = normalize(tang + vec3(wv.x, 0., wv.y) * 2. * s);
  return p;
}
vec3 gBladeVertex(float wide, out vec3 nrm, out float gs, out vec2 blob){
  float kind = floor(aC.w + .5), lv = position.z, side = position.x, len = aB.x, hw;
  if (kind < 1.5) { gs = position.y; hw = aB.y * .5 * gTaper(gs); blob = vec2(side, -9.); }
  else if (kind < 2.5) {                                                    // bulrush: thin stem, a brown cylinder on top and a short tip
    float e = .014 / len, hl = (.10 + .12 * aC.z) / len, s0 = 1. - hl - .06 / len;
    gs = lv < .5 ? 0. : lv < 1.5 ? s0 * .5 : lv < 2.5 ? s0 : lv < 3.5 ? s0 + e : lv < 4.5 ? s0 + hl - e : lv < 5.5 ? s0 + hl : 1.;
    hw = (lv > 2.5 && lv < 4.5) ? aB.y * .5 : (lv < 2.5 ? .0034 : .0016); blob = vec2(side, (gs - s0) / hl);
  } else {                                                                  // flower: thin stem, a round head facing the camera at the end
    float rb = aB.y * .5, sc = 1. - 1.25 * rb / len, off = lv < 2.5 ? -1.25 : lv < 3.5 ? -.6 : lv < 4.5 ? 0. : lv < 5.5 ? .6 : 1.25;
    gs = lv < .5 ? 0. : lv < 1.5 ? sc * .55 : sc + off * rb / len;
    hw = lv < 2.5 ? .0022 : lv < 3.5 ? rb * 1.1 : lv < 4.5 ? rb * 1.25 : rb * 1.1; blob = vec2(side * hw / rb, (gs - sc) * len / rb);
  }
  vec3 tang; float stiff = kind < .5 ? 1. : (kind < 1.5 ? .42 : (kind < 2.5 ? .36 : .9));
  vec3 p = gBlade(aA.xyz, aA.w, len, aB.z, aB.w, aC.x, stiff, gs, tang);
  vec3 vd = normalize(cameraPosition - uOrg - p), sv = cross(tang, vd); sv /= max(length(sv), 1e-4);
  vec2 dh = vec2(cos(aA.w), sin(aA.w)); float a = aB.z + aB.w * gs;
  vec3 nf = vec3(-cos(a) * dh.x, sin(a), -cos(a) * dh.y); nf *= (dot(nf, uSun) < 0. ? -1. : 1.);      // the face of the blade turned to the sun
  nrm = normalize(vec3(0., .66, 0.) + nf * .30 + sv * side * .2);
  return p + sv * (side * hw * wide);
}
`;
function makeBladeMaterials(S) {
  // uGk: translucency, ambient occlusion at the root, diffuse wrap, brightness
  const bu = { uCastKeep: { value: .62 }, uCastWide: { value: 1.45 }, uFakeAll: { value: 0 }, uGk: { value: new THREE.Vector4(.85, .64, .5, 1.10) } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'polder-blade';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, S.u, bu);
    sh.vertexShader = S.glsl + 'uniform float uFakeAll; varying float vS, vFake; varying vec3 vTint, vGp; varying vec2 vBlob;\n' + BLADE_VS + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; float gS; vec2 gB; vec3 gP = gBladeVertex(1., objectNormal, gS, gB);')
      .replace('#include <begin_vertex>', /* glsl */`vec3 transformed = gP; vS = gS; vBlob = gB; vGp = gP;
        float gK = floor(aC.w + .5); vTint = vec3(gK > 1.5 ? aC.y : clamp(aC.y + (texture2D(uNoise, aA.xz * .083).r - .5) * .9, 0., 1.), aC.z, gK);
        vFake = max(uFakeAll, smoothstep(24., 46., gHero(aA.xz)));`);
    sh.fragmentShader = S.glsl + 'uniform vec4 uGk; varying float vS, vFake; varying vec3 vTint, vGp; varying vec2 vBlob; float gAo, gOcc; vec3 gTr;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float gK = floor(vTint.z + .5), gH = vTint.x, gV = vTint.y; vec3 gC; gAo = mix(uGk.y, 1., smoothstep(0., .7, vS)); float gT = .35 + .65 * vS;
        if (gK < .5) {                                                       // grass: dark root → fresh green → yellow-green tip
          gC = mix(mix(${V3('#2e5418')}, ${V3('#40601c')}, gH), mix(${V3('#84b64e')}, ${V3('#a6c856')}, gH), smoothstep(0., .32, vS));
          gC = mix(gC, mix(${V3('#b2dc6a')}, ${V3('#c8e274')}, gH), smoothstep(.4, 1., vS)) * (.90 + .22 * gV);
          gC = mix(gC, ${V3('#c3c274')}, step(.965, fract(gV * 17.3)) * .55 * smoothstep(.15, .8, vS));                 // now and then a dry blade
        } else if (gK < 1.5) {                                               // reed and sedge: darker, tips turn yellow
          gC = mix(${V3('#27421a')}, mix(${V3('#4f8234')}, ${V3('#6f9a3c')}, gH), smoothstep(0., .4, vS));
          gC = mix(gC, ${V3('#b3b560')}, smoothstep(.62, 1., vS) * (.35 + .5 * gH)) * (.82 + .36 * gV);
          gC = mix(gC, ${V3('#b7a468')}, step(.86, fract(gV * 13.7)) * .7); gAo = mix(.45, 1., smoothstep(0., .45, vS));
        } else if (gK < 2.5) {                                               // bulrush
          float hd = step(0., vBlob.y) * step(vBlob.y, 1.);
          gC = mix(${V3('#7d9646')}, ${V3('#4c311f')} * (1. - .5 * vBlob.x * vBlob.x) * (.85 + .3 * gV), hd); gAo = mix(.5, 1., smoothstep(0., .4, vS)); gT *= 1. - hd;
        } else {                                                             // flower: white daisy, yellow buttercup, red poppy
          gC = ${V3('#5f8f34')}; gAo = mix(.5, 1., smoothstep(0., .4, vS));
          if (vBlob.y > -1.2) {
            float r = length(vBlob), an = atan(vBlob.y, vBlob.x), pet;
            if (gH < .4) { pet = .56 + .44 * pow(abs(cos(an * 3. + gV * 6.)), .6); if (r > pet) discard; gC = mix(${V3('#e8b93a')}, ${V3('#eeeadb')}, smoothstep(.26, .36, r)); }
            else if (gH < .74) { pet = .66 + .34 * pow(abs(cos(an * 2.5 + gV * 6.)), .5); if (r > pet) discard; gC = mix(${V3('#d99a22')}, ${V3('#eccb38')}, smoothstep(.2, .4, r)); }
            else { pet = .9 + .1 * abs(cos(an * 2. + gV * 6.)); if (r > pet) discard; gC = mix(${V3('#241418')}, ${V3('#cf3628')}, smoothstep(.2, .32, r)); }
            gT = .25; gAo = 1.;
          }
        }
        gTr = gC * vec3(1.25, 1.12, .5) * gT * uGk.x;                        // translucency: light passing through a leaf is yellower
        gOcc = mix(1., mix(.32, 1., smoothstep(0., .8, vS)), vFake);         // where blades cast no real shadow, the lower blade is shaded by height
        diffuseColor.rgb = gUnder(gC * uGk.w, vGp); gTr = gUnder(gTr, vGp);`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
        void RE_Direct_Blade( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          float dif = clamp((dot(geometryNormal, directLight.direction) + uGk.z) / (1. + uGk.z), 0., 1.);
          float back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.); back = back * back * (.45 + .55 * back);      // looking against the sun
          reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * gOcc * (dif * material.diffuseColor + gTr * (.10 + .95 * back));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Blade`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= gAo; reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectSpecular = vec3(0.);');
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.customProgramCacheKey = () => 'polder-blade-depth';
  depth.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, S.u, bu);
    sh.vertexShader = S.glsl + 'uniform float uCastKeep, uCastWide;\n' + BLADE_VS + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`vec3 gN; float gS; vec2 gB; vec3 transformed = gBladeVertex(uCastWide, gN, gS, gB);
      if (aC.x > uCastKeep * (1. - smoothstep(24., 46., gHero(aA.xz))) || aC.w > 2.5) transformed = vec3(0., -9999., 0.);`);   // only part of the (wider) blades cast a shadow, none far from the focus
  };
  return { mat, depth, cast: true };
}

function buildVegetation(ctx, S, heroD) {
  const R = rng(20231), road = dryRoad;
  const TILE = 16, X0 = -128, Z0 = -112, NTX = 19, NTZ = 16, CELL = .5, NC = TILE / CELL;
  const D0 = 10, T0 = 78, W0 = .019, MX = PM.MOUND, CR = PM.CROSS, CN = PM.CANAL;   // D0 = radius of full density, T0 = tufts per m², W0 = blade width
  const tiles = new Map(), tileOf = (x, z) => { const k = Math.floor((x - X0) / TILE) + 1000 * Math.floor((z - Z0) / TILE); let t = tiles.get(k); if (!t) { t = { grass: [], plant: [] }; tiles.set(k, t); } return t; };
  const put = (arr, x, y, z, phi, len, w, th0, kap, seed, hue, val, kind) => arr.push(x, y, z, phi, len, w, th0, kap, seed, hue, val, kind);

  // density and height of the grass at a point (null = none)
  const info = (x, z) => {
    const hd = heroD(x, z); if (hd > 134) return null;
    const zn = PM.zones(x, z); if (zn.canal > .6 || zn.notch > .55 || zn.field > .6) return null;
    const y = PM.height(x, z); if (z < -7 && z > CN.z0 - 2 && y < CN.level + .02) return null;                        // under the canal water (only reeds there)
    const f = Math.max(1, hd / D0), m = Math.hypot((x - MX.x) / MX.rx, (z - MX.z) / MX.rz);
    const dike = sst(-10.4, -9.4, z) * sst(1.5, .5, z), mound = 1 - sst(.92, 1.1, m), cross = (1 - sst(8.0, 9.6, Math.abs(x - CR.x))) * sst(-7.2, -6.2, z);
    const bank = sst(CN.z0 + .3, CN.z0 - 1.0, z) * sst(CN.z0 - 30, CN.z0 - 14, z);
    let rel = lerp(.55, 1, Math.max(dike, mound, cross, bank)), h0 = .27, h1 = .50, flood = 0;                        // very dense: dike, mound, cross road, far bank; medium elsewhere
    rel *= (1 - sst(.2, .6, zn.field)) * (1 - sst(.15, .55, zn.notch)) * (1 - .95 * sst(.25, .8, Math.max(zn.path * (z < -6.7 ? sst(-7.6, -6.7, z) : 1), road(x, z)))) * (1 - .97 * sst(.2, .6, zn.yard));
    if (z > PM.POLDER.zMin && x < PM.POLDER.xMax) {                                                                   // flooded polder: sparse tufts of meadow grass, denser at the dry edges
      const dep = PM.LEVEL_MAX - y; flood = sst(-.04, .12, dep);
      if (flood > 0) { const clump = sst(.44, .66, fbm(x * .19 + 3.3, z * .19 + 9.1, 3)); rel = lerp(rel, (.10 + .8 * clump) * sst(.8, .5, dep), flood); h0 = lerp(h0, .40, flood); h1 = lerp(h1, .68, flood); }
    }
    rel *= 1 - sst(100, 134, hd); if (rel < .003) return null;
    return { n: T0 * rel * Math.pow(f, -1.12), nb: Math.pow(f, -.6), wm: Math.pow(f, .62), h0, h1, flood, f, slope: Math.max(dike, mound, cross) };
  };
  const tuft = (arr, x, z, I) => {
    const y = PM.height(x, z) - .012, pn = fbm(x * .31 + 11, z * .31 + 5, 2), big = R() < .18, n = Math.max(3, Math.round(((big ? 14 : 8) + R() * (big ? 8 : 6)) * I.nb));
    const H = lerp(I.h0, I.h1, R()) * (.82 + .4 * pn) * (big ? 1.14 : 1), fan = (1 - .5 * I.flood) * (.7 + R() * .6), phi0 = R() * 6.2832, hue = clamp(.5 + (R() - .5) * .55 + .1 * I.flood), tv = R();
    for (let i = 0; i < n; i++) {
      const ring = i < 2 ? R() * .3 : .3 + R() * .7, phi = phi0 + (i + R() * .7) * 2.39996, rr = .01 + R() * (big ? .05 : .035);
      put(arr, x + Math.cos(phi) * rr, y, z + Math.sin(phi) * rr, phi, H * (1.04 - ring * .3 + (R() - .5) * .3), W0 * (.72 + R() * .56) * I.wm * (big ? 1.12 : 1), ring * fan * .62, .2 + ring * fan * .7 + R() * .35, R(), hue, clamp(tv * .6 + R() * .4), 0);
    }
  };
  // flowers: clumps of daisies / buttercups, single poppies (only on slopes near the focus)
  const flower = (arr, x, z, type, I) => { const y = PM.height(x, z) - .01, big = type > .74; put(arr, x, y, z, R() * 6.2832, (big ? .42 : .30) + R() * .16, (big ? .062 : type < .4 ? .042 : .030) * (.85 + R() * .3) * Math.pow(I.f, .4), R() * .16, .1 + R() * .35, R(), type, R(), 3); };
  for (let tz = 0; tz < NTZ; tz++) for (let tx = 0; tx < NTX; tx++) {
    const ox = X0 + tx * TILE, oz = Z0 + tz * TILE; if (heroD(ox + TILE / 2, oz + TILE / 2) > 134 + TILE) continue;
    for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
      const x = ox + (cx + .5) * CELL, z = oz + (cz + .5) * CELL, I = info(x, z); if (!I) continue;
      const T = tileOf(x, z), cnt = I.n * CELL * CELL, k = Math.floor(cnt + R());
      for (let i = 0; i < k; i++) tuft(T.grass, ox + (cx + R()) * CELL, oz + (cz + R()) * CELL, I);
      if (I.slope > .5 && I.flood < .1 && I.f < 6) {
        const fx = fbm(x * .23 + 40, z * .23 + 7, 2), fy = fbm(x * .17 + 3, z * .17 + 60, 2), fd = (sst(.55, .72, fx) * 2.6 + .12) * Math.pow(I.f, -1.3) * CELL * CELL;
        for (let i = Math.floor(fd + R()); i > 0; i--) flower(T.plant, ox + (cx + R()) * CELL, oz + (cz + R()) * CELL, R() < .07 ? .9 : (fy > .5 ? .2 : .55), I);
      }
    }
  }
  // reeds, sedge and bulrushes: clumps on the canal banks, at the ditches and around the foot of the mound
  const clump = (x, z, tall) => {
    const hd = heroD(x, z); if (hd > 150) return; const f = Math.max(1, hd / 14), T = tileOf(clamp(x, X0 + .1, X0 + NTX * TILE - .1), clamp(z, Z0 + .1, Z0 + NTZ * TILE - .1)).plant;
    const y = PM.height(x, z) - .02, n = Math.max(5, Math.round((tall ? 26 : 20) * (.7 + R() * .6) * Math.pow(f, -.9))), H = tall ? 1.05 + R() * .75 : .5 + R() * .3, hue = R(), rad = (tall ? .16 : .12) * (1 + R());
    for (let i = 0; i < n; i++) { const a = R() * 6.2832, r = Math.sqrt(R()) * rad, ring = R(); put(T, x + Math.cos(a) * r, y, z + Math.sin(a) * r, a + (R() - .5), H * (.6 + R() * .5), (tall ? .024 : .016) * (.7 + R() * .6) * Math.pow(f, .6), ring * (tall ? .22 : .5), .08 + ring * (tall ? .5 : 1.1) + R() * .25, R(), hue, R(), 1); }
    if (tall && R() < .7) for (let i = 2 + (R() * 3 | 0); i > 0; i--) { const a = R() * 6.2832, r = Math.sqrt(R()) * rad * .7; put(T, x + Math.cos(a) * r, y, z + Math.sin(a) * r, a, H * (.95 + R() * .25), (.03 + R() * .01) * Math.pow(f, .45), R() * .1, .03 + R() * .12, R(), hue, R(), 2); }
  };
  const bisect = (x, za, zb, lvl) => { for (let i = 0; i < 18; i++) { const zm = (za + zb) / 2; if ((PM.height(x, zm) - lvl) * (PM.height(x, za) - lvl) > 0) za = zm; else zb = zm; } return (za + zb) / 2; };
  for (let x = -112; x < 152; x += 1.3 + R() * 3.6) if (Math.abs(x) > 8) clump(x, bisect(x, -7.0, -10.4, CN.level) - .1 - R() * .8, R() < .7);       // canal bank at the dike (left free behind the sluice: the silhouette of a person at the wheel)
  for (let x = -112; x < 152; x += 1.2 + R() * 3.2) clump(x, bisect(x, CN.z0 - 1.6, CN.z0 + 1.6, CN.level) + .1 + R() * .7, R() < .75);              // far bank
  const dz = PM.DITCHES;
  for (const d of dz.alongZ) for (let z = 4; z < 112; z += 2.0 + R() * 3.4) clump(d + (R() < .5 ? -1 : 1) * (dz.w * .5 + R() * .5), z, R() < .65);
  for (const d of dz.alongX) for (let x = -112; x < CR.x - 11; x += 2.2 + R() * 3.8) clump(x, d + (R() < .5 ? -1 : 1) * (dz.w * .5 + R() * .5), R() < .65);
  for (let a = 0; a < 6.2832; a += (1.6 + R() * 2.2) / 9) { const m = .985 + R() * .06, x = MX.x + Math.cos(a) * MX.rx * m, z = MX.z + Math.sin(a) * MX.rz * m; if (z > 1.2 && PM.height(x, z) < PM.LEVEL_MAX + .12) clump(x, z, R() < .6); }

  // tiles → meshes
  const M = makeBladeMaterials(S), hi = bladeBase(6), lo = bladeBase(3), group = new THREE.Group(); group.name = 'vegetation'; let blades = 0, plants = 0; const meshes = [];
  const mk = (src, base, cx, cz, cast) => {
    const n = src.length / 12; if (!n) return 0; const a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 4), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[i] = i; for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }   // random order: fewer instances = an even thinning
    for (let i = 0; i < n; i++) { const o = order[i] * 12; a.set(src.slice(o, o + 4), i * 4); b.set(src.slice(o + 4, o + 8), i * 4); c.set(src.slice(o + 8, o + 12), i * 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', base.position); g.setIndex(base.index);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 1, cz), TILE * .7072 + 3.5);
    const mesh = new THREE.Mesh(g, M.mat); mesh.customDepthMaterial = M.depth; mesh.receiveShadow = true; mesh.castShadow = cast;
    const refl = Math.ceil(n * .4);                                           // the reflection on the water (another camera) needs fewer blades
    mesh.onBeforeRender = (r, s, cam, geo) => { geo.instanceCount = cam === ctx.camera ? n : refl; }; mesh.onBeforeShadow = (r, o, cam, sc, geo) => { geo.instanceCount = n; };
    group.add(mesh); meshes.push(mesh); return n;
  };
  for (const [k, T] of tiles) {
    const tx = k % 1000, tz = Math.floor(k / 1000), cx = X0 + (tx + .5) * TILE, cz = Z0 + (tz + .5) * TILE, hd = heroD(cx, cz), cast = M.cast && hd < 46 + TILE;
    blades += mk(T.grass, hd < 30 ? hi : lo, cx, cz, cast); plants += mk(T.plant, hi, cx, cz, cast);
  }
  return { group, blades, plants, tiles: meshes.length };
}

// ── 3. CABBAGES ────────────────────────────────────────────────────────────────────────────────────────────────────────
function cabbageTexture() {
  return canvasTex(1024, 512, (c, W, H) => {
    const R = rng(4242);
    // left half: a leaf (u across, v from the stalk to the tip): light midrib and side veins
    c.fillStyle = 'rgb(224,228,214)'; c.fillRect(0, 0, 512, H);
    for (let i = 0; i < 90; i++) { const x = R() * 512, y = R() * H, r = 14 + R() * 40, g = c.createRadialGradient(x, y, 0, x, y, r), v = R() < .5 ? 200 : 238; g.addColorStop(0, `rgba(${v},${v + 6},${v - 8},.35)`); g.addColorStop(1, `rgba(${v},${v + 6},${v - 8},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    const vein = (pts, w0, w1, col) => { for (let i = 0; i < pts.length - 1; i++) { c.strokeStyle = col; c.lineWidth = w0 + (w1 - w0) * i / (pts.length - 1); c.lineCap = 'round'; c.beginPath(); c.moveTo(...pts[i]); c.lineTo(...pts[i + 1]); c.stroke(); } };
    const LV = 'rgb(246,250,226)';
    for (let k = 0; k < 9; k++) for (const sd of [-1, 1]) {
      const y0 = H - 40 - k * 50 - R() * 14, pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([256 + sd * (t * 236), y0 - t * 78 - t * t * (40 + k * 6) + Math.sin(t * 5 + k) * 3]); }
      vein(pts, 5 - k * .3, 1.1, LV);
      for (let q = 1; q < 4; q++) { const [bx, by] = pts[q * 2 + 1], s2 = []; for (let i = 0; i <= 5; i++) { const t = i / 5; s2.push([bx + sd * t * 34, by - t * 30 * (q % 2 ? 1 : -1) - t * 6]); } vein(s2, 2.2, .8, 'rgba(244,248,226,.8)'); }
    }
    vein(Array.from({ length: 12 }, (_, i) => [256 + Math.sin(i * .7) * 2, H - 4 - i * (H - 20) / 11]), 17, 3, LV);
    // right half: the head from above: overlapping leaves in a spiral, veins run from the rim to the edge of each leaf
    const cx = 768, cy = 256; c.fillStyle = 'rgb(206,216,186)'; c.fillRect(512, 0, 512, H);
    const g0 = c.createRadialGradient(cx, cy, 10, cx, cy, 250); g0.addColorStop(0, 'rgba(236,242,214,1)'); g0.addColorStop(.6, 'rgba(220,228,198,.6)'); g0.addColorStop(1, 'rgba(200,210,180,0)'); c.fillStyle = g0; c.fillRect(512, 0, 512, H);
    for (let k = 0; k < 6; k++) {
      const a = k * 2.2 + .4, rr = 150 - k * 21, ox = cx + Math.cos(a) * (84 - k * 12), oy = cy + Math.sin(a) * (84 - k * 12);
      c.save(); c.beginPath(); c.rect(512, 0, 512, H); c.clip();
      c.beginPath(); c.arc(ox, oy, rr, 0, 6.2832); c.fillStyle = `rgb(${208 + k * 5},${218 + k * 4},${186 + k * 6})`; c.fill();
      c.lineWidth = 7; c.strokeStyle = 'rgba(150,172,118,.5)'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,255,244,.9)'; c.beginPath(); c.arc(ox, oy, rr - 7, 0, 6.2832); c.stroke();
      c.beginPath(); c.arc(ox, oy, rr - 9, 0, 6.2832); c.clip();
      const bx = ox + Math.cos(a) * rr * .98, by = oy + Math.sin(a) * rr * .98;                                              // the leaf base is on the rim of the head
      for (let v = -3; v <= 3; v++) { const pts = [], da = a + Math.PI + v * .36; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([bx + Math.cos(da + v * .05 * t) * t * rr * 1.7, by + Math.sin(da + v * .05 * t) * t * rr * 1.7]); } vein(pts, v === 0 ? 6 : 3.2, .9, 'rgb(252,254,240)'); }
      c.restore();
    }
  });
}
// one plant: head (Ø 0.36) + wrapper leaves + a rosette of spreading leaves; local coordinates: y = 0 is the top of the ridge
function cabbageGeo(seed, loose = false) {
  const R = rng(seed), pos = [], nor = [], uv = [], col = [], idx = [], c0 = new THREE.Color(), c1 = new THREE.Color(), cc = new THREE.Color();
  const grid = (nu, nv, fn, flip) => {
    const base = pos.length / 3, e = 1e-3, P = (u, v) => fn(u, v).p;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, o = fn(u, v), a = P(Math.min(1, u + e), v), b = P(Math.max(0, u - e), v), d = P(u, Math.min(1, v + e)), f = P(u, Math.max(0, v - e));
      const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = d[0] - f[0], vy = d[1] - f[1], vz = d[2] - f[2]; let n = o.n || (flip ? [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] : [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux]);
      const l = Math.hypot(...n) || 1; pos.push(...o.p); nor.push(n[0] / l, n[1] / l, n[2] / l); uv.push(...o.uv); col.push(...o.c);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, f = d + 1; flip ? idx.push(a, b, d, b, f, d) : idx.push(a, d, b, b, d, f); }
  };
  const RH = .18, RY = .168, CY = .228, lump = R() * 6.28;
  // head
  c0.set('#e4f1b4'); c1.set('#b2d882');
  grid(loose ? 28 : 16, loose ? 16 : 10, (u, v) => {
    const ph = u * 6.2832, th = v * Math.PI, r = RH * (1 + .035 * Math.sin(3 * ph + lump + 1.3 * Math.sin(2 * th)) * Math.sin(th)), x = r * Math.sin(th) * Math.cos(ph), z = r * Math.sin(th) * Math.sin(ph), y = CY + RY * Math.cos(th) * (1 + .03 * Math.sin(ph * 2 + lump));
    cc.copy(c0).lerp(c1, sst(.25, .85, v));
    return { p: [x, y, z], n: [Math.sin(th) * Math.cos(ph) / RH, Math.cos(th) / RY, Math.sin(th) * Math.sin(ph) / RH], uv: [.5 + .5 * (x / (2.25 * RH) + .5), z / (2.25 * RH) + .5], c: [cc.r, cc.g, cc.b] };
  }, true);
  // wrapper leaves: they hug the head, the upper edge peels away
  const nw = 3;
  for (let k = 0; k < nw; k++) {
    const pk = k * 6.2832 / nw + R() * .5, dph = 1.15 + R() * .28, t0 = .92 + R() * .36, t1 = 2.62, ph0 = R() * 6.28, peel = .10 + R() * .14; c0.set('#a3cc74').offsetHSL((R() - .5) * .03, 0, (R() - .5) * .05); c1.set('#cfe5a2');
    grid(loose ? 12 : 8, loose ? 8 : 6, (u, v) => {
      const th = t1 + (t0 - t1) * v, wd = Math.pow(Math.sin(Math.PI * (.1 + .84 * v)), .6), ph = pk + (u - .5) * 2 * dph * wd, e = Math.abs(u - .5) * 2;
      const r = RH * (1.05 + peel * sst(.5, 1, v) + .07 * e * e * e + .02 * Math.sin(u * 13 + ph0) * sst(.55, 1, v));
      cc.copy(c0).lerp(c1, sst(.35, 1, v) * .8 + e * e * .2);
      return { p: [r * Math.sin(th) * Math.cos(ph), CY + r * (RY / RH) * Math.cos(th), r * Math.sin(th) * Math.sin(ph)], uv: [.02 + .46 * u, .03 + .94 * v], c: [cc.r, cc.g, cc.b] };
    }, true);
  }
  // rosette: big leaves rise from the stalk and bend down at the end; wavy edge
  const nl = loose ? 3 : 8;
  for (let k = 0; k < nl; k++) {
    const up = !loose && k >= 5, ph = (up ? (k - 5) * 2.094 + .9 : k * 6.2832 / Math.min(nl, 5)) + (R() - .5) * .5, len = (loose ? .2 : up ? .25 : .31) * (.9 + R() * .22), wm = (loose ? .09 : up ? .115 : .14) * (.9 + R() * .22);
    const a0 = (up ? .72 : .3) + R() * .28, curl = (up ? .7 : 1.0) + R() * .5, rph = R() * 6.28, cup = .32 + R() * .2, cs = Math.cos(ph), sn = Math.sin(ph), NS = 12, sp = [[.06, .035]];
    for (let i = 1; i <= NS; i++) { const s = (i - .5) / NS, a = a0 - curl * Math.pow(s, 1.4); sp.push([sp[i - 1][0] + Math.cos(a) * len / NS, sp[i - 1][1] + Math.sin(a) * len / NS]); }
    c0.set(up ? '#74ad54' : '#588f47').offsetHSL((R() - .5) * .035, (R() - .5) * .08, (R() - .5) * .07); c1.set('#9cc874');
    grid(loose ? 8 : 6, loose ? 10 : 8, (u, v) => {
      const s = v, fi = s * NS, i0 = Math.min(NS - 1, Math.floor(fi)), t = fi - i0, r = sp[i0][0] + (sp[i0 + 1][0] - sp[i0][0]) * t, y = sp[i0][1] + (sp[i0 + 1][1] - sp[i0][1]) * t;
      const tr = sp[i0 + 1][0] - sp[i0][0], ty = sp[i0 + 1][1] - sp[i0][1], tl = Math.hypot(tr, ty), nr = -ty / tl, ny = tr / tl;                       // normal in the plane of the leaf (up)
      const e = (u - .5) * 2, w = wm * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, s * .97 + .015), .8)), .75), lift = (cup * e * e * (1 - 1.5 * s) + .13 * Math.pow(Math.abs(e), 1.5) * Math.sin(s * 11 + e * 2 + rph)) * w;
      const rr = r + nr * lift, yy = Math.max(.006, y + ny * lift);
      cc.copy(c0).lerp(c1, (1 - sst(.0, .3, s)) * .7 + Math.pow(Math.abs(e), 3) * .25);
      return { p: [rr * cs - e * w * sn, yy, rr * sn + e * w * cs], uv: [.02 + .46 * u, .03 + .94 * v], c: [cc.r, cc.g, cc.b] };
    }, true);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
function buildCabbages(S, RG, SH, clear) {
  const R = rng(777), FD = PM.FIELD, W = PM.WASH, group = new THREE.Group(); group.name = 'cabbage';
  const mat = new THREE.MeshStandardMaterial({ map: cabbageTexture(), vertexColors: true, roughness: .8, metalness: 0, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'polder-cabbage';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, S.u);
    sh.vertexShader = 'varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvGp = (instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\nvGp = transformed;\n#endif');
    sh.fragmentShader = 'varying vec3 vGp;\n' + S.glsl + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = gUnder(diffuseColor.rgb, vGp);')
      .replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
        void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          float dif = clamp((dot(geometryNormal, directLight.direction) + .3) / 1.3, 0., 1.), back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.);
          reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * material.diffuseColor * (dif + vec3(1.15, 1.08, .5) * (.5 * back * back));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`);
  };
  // rooted heads: rows along X by PM.FIELD; in front of the sluice (PM.WASH) the stream tore them out; none on the clear spots
  const list = [[], [], []];
  for (let j = 0, z = FD.z0; z <= FD.z1 + 1e-6; z = FD.z0 + (++j) * FD.row) for (let i = 0, x0 = FD.x0 + R() * .3; x0 + i * FD.step <= FD.x1; i++) {
    const x = x0 + i * FD.step + (R() - .5) * .14, zz = z + (R() - .5) * .08, v = R() * 3 | 0, s = .88 + R() * .26, a = R() * 6.2832, tx = (R() - .5) * .16, tz = (R() - .5) * .16;
    if (Math.abs(x) < W.x && zz < W.z) continue; if (PM.zones(x, zz).field < .5) continue;
    if (clear.some(([cx, cz, r]) => Math.abs(x - cx) < r && Math.abs(zz - cz) < r)) continue;
    list[v].push({ x, y: PM.height(x, zz) + RG.top(x, zz, 1) - .012, z: zz, s, a, tx, tz, tint: R() });
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(); let count = 0;
  list.forEach((ls, v) => {
    const m = new THREE.InstancedMesh(cabbageGeo(100 + v * 17), mat, ls.length); m.castShadow = m.receiveShadow = true;
    ls.forEach((o, i) => { e.set(o.tx, o.a, o.tz); q.setFromEuler(e); M.compose(p.set(o.x, o.y, o.z), q, sc.setScalar(o.s)); m.setMatrixAt(i, M); m.setColorAt(i, col.setHSL(.24 + (o.tint - .5) * .03, .0, .92 + o.tint * .16)); });
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); group.add(m); count += ls.length;
  });
  // heads floating in front of the sluice: [x, z at time tr, speed vx, vz, phase, scale, tr]; two by the gauge (PM.P.pole), the others slowly drift away from the sluice
  const P = PM.P.pole, FL = [[P.x - .36, P.z + .24, .004, .030, .3, 1.0, 3.2], [P.x + .28, P.z - .18, .010, .024, 2.1, .94, 3.2], [-.80, 1.00, -.020, .050, 4.0, 1.02, 0], [1.12, 1.30, .030, .046, 5.2, .92, 0],
    [-1.25, 1.75, -.040, .070, 1.2, 1.05, 0], [.55, 2.35, .020, .092, 3.3, .9, 0], [-1.05, 2.60, -.046, .066, .7, 1.0, 0], [1.25, 3.00, .042, .074, 2.7, .96, 0], [-.10, 3.22, .004, .10, 5.9, 1.04, 0]];
  const fm = new THREE.InstancedMesh(cabbageGeo(555, true), mat, FL.length); fm.castShadow = fm.receiveShadow = true; fm.frustumCulled = false; group.add(fm);
  FL.forEach((f, i) => fm.setColorAt(i, col.setHSL(.24, 0, .98 + (i % 3) * .04))); fm.instanceColor.needsUpdate = true;
  const TAU = 5, drift = t => TAU * (1 - Math.exp(-Math.max(t, 0) / TAU));
  const update = t => {
    const wy = SH.level;
    FL.forEach(([x, z, vx, vz, ph, s, tr], i) => {
      const d = drift(t) - drift(tr);
      p.set(x + vx * d + Math.sin(t * .7 + ph) * .012, wy - .20 * s + Math.sin(t * 2.1 + ph) * .011, z + vz * d + Math.cos(t * .6 + ph * 1.3) * .012);
      e.set(Math.sin(t * 1.4 + ph) * .07, ph * 1.7 + t * .13 * (i % 2 ? 1 : -1), Math.sin(t * 1.1 + ph * 2) * .06); q.setFromEuler(e); M.compose(p, q, sc.setScalar(s)); fm.setMatrixAt(i, M);
    });
    fm.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { group, count, floating: FL.length, update, float: fm };
}

// ── module ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const SH = PM.shared(ctx, o), segs = segsOf(o.focus || FOCUS), heroD = focusD(segs);
  const S = makeShared(ctx, SH, segs), group = new THREE.Group(); group.name = 'polderGround'; group.position.copy(SH.org); ctx.scene.add(group);
  const terrain = buildTerrain(S); group.add(terrain.mesh);
  const veg = buildVegetation(ctx, S, heroD); group.add(veg.group);
  const cab = buildCabbages(S, terrain.RG, SH, o.clear || []); group.add(cab.group);
  const stats = { terrainVerts: terrain.verts, blades: veg.blades, plants: veg.plants, tiles: veg.tiles, cabbages: cab.count, floating: cab.floating };
  // floating heads exist only while the field is flooded above the ridges
  const set = (s = {}) => { if (s.flood != null) SH.setFlood(s.flood); if (s.level != null) SH.setLevel(s.level); cab.float.visible = SH.level > .12; };
  set({});
  return { group, stats, set, update(t) { cab.float.visible = SH.level > .12; cab.update(t); } };
}
