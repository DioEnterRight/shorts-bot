// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/yard.js: the ground of the depot set (a 1905 mountain railway depot, morning). A cinder and earth yard with puddles, wet patches, wheel ruts and grass edges;
// two tracks (ballast bed with individual stones, sleepers, flat-bottom rails, tie plates); a forested hill behind the depot with a double track climbing it in a cutting;
// bushes at the foot of the hill and a log fence along the edge of the meadow. The buildings are in sets/depot_kit.js, depot life in sets/depot.js, the locomotive in props/loco.js;
// sets/depot_demo.js assembles all of it (pattern for a film). Light state: 'yard' (core/layout.js).
// WORLD: track axis X (the locomotive faces +X), tracks at z = L.TRACK_Z, ground y = 0, rail head y = L.RAIL_TOP. The hill lies in direction FWD (from the main camera past the depot).
// API: build(ctx, o) → { group, hill, hillH(x, z), FWD, RGT, uv(x, z) → [u, v] (u = distance along the main camera's view direction, v = to its right), at(u, v) → [x, z], place(depth, right) → [x, z] }
//   o.x0 = west end of the tracks in x (default -170; -60.6 ends them inside the engine shed). hill = group of the hill, forest and hill track (hide it for close interior shots).
//   demo(ctx) → { dur, update(t) }: ?m=sets/yard = the empty yard (no locomotive, no buildings), t = 0 from the main camera L.CAM0, t = 1 low view along the track.
//   The demo uses world/sky_simple.js with its 'gold' preset (the depot morning sky) baked as the 'yard' sky light.
// Units: metres, Y up. Deterministic (seeded rng, no Math.random).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
const { G, rng, fbm, vnoise, sst, rgb, mul, mixc } = M;
const C = h => new THREE.Color(h);

export const FWD = [-.928, -.373], RGT = [.373, -.928], CAM_U = -16.17, CAM_V = -.656;   // from L.CAM0 (position → target)                                   // view direction of the main camera in the XZ plane (unit) and its right side; camera position in (u, v)
export const uv = (x, z) => [x * FWD[0] + z * FWD[1], x * RGT[0] + z * RGT[1]];
export const at = (u, v) => [u * FWD[0] + v * RGT[0], u * FWD[1] + v * RGT[1]];
// place relative to the main camera: depth = distance in front of the camera (m), right = to the right of the view axis (m) → [x, z]
export const place = (depth, right) => at(depth + CAM_U, right + CAM_V);
// hill behind the depot: flat up to u = 92 m, then it rises until u = 330 m to about 60 m on the left and 130 m on the right (look target: the slope climbs up to the right)
export function hillH(x, z) { const [u, v] = uv(x, z), k = sst(92, 330, u);
  return k * 104 * (.60 + .66 * sst(-95, 95, v)) + sst(96, 180, u) * (fbm(u * .011 + 3, v * .011 + 7) - .5) * 26 + sst(110, 200, u) * (fbm(u * .045, v * .045 + 2) - .5) * 6; }

// ── ground: cinders and earth with puddles (puddles and wet patches are computed in the shader from the world position, so they get a sharp edge) ──
function groundMat() { const a = rgb('#3a3230'), b = rgb('#55483f'), cGrav = rgb('#72675e');
  const t = M.bake(1024, (u, v) => { const n = M.pn(u, v, 5, 2), f = M.pn(u, v, 38, 9), g = M.pn(u, v, 90, 4);
    const st = sst(.56, .72, g) * .8;                                                                    // small pebbles
    let c = mixc(a, b, n * .9); c = mixc(c, cGrav, st * .7); c = mul(c, .82 + f * .36); return [c[0], c[1], c[2], f * .45 + st * .55, .9 - st * .15]; }, { strength: 3.4, rough: true });
  for (const k of ['map', 'normalMap', 'roughnessMap']) t[k].repeat.set(1 / 5, 1 / 5);
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: 1.0 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp;
      float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
      float gf(vec2 p){ return gn(p) * .55 + gn(p * 2.1 + 3.7) * .3 + gn(p * 4.3 + 9.1) * .15; }`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse, opacity );
      float pN = gf(vWp.xz * .21 + vec2(4.2, 1.3)); float pOut = smoothstep(46., 34., length(vWp.xz - vec2(-6., -4.)));
      float pud = smoothstep(.635, .655, pN) * pOut, wet = smoothstep(.54, .64, pN) * pOut; float big = gf(vWp.xz * .035);
      float gU = dot(vWp.xz, vec2(-.928, -.373)), gV = dot(vWp.xz, vec2(.373, -.928)), gNz = gf(vWp.xz * .085 + 7.) * 18. - 9.; float grass = max(smoothstep(59., 71., gU + gNz), smoothstep(44., 58., abs(gV) + gNz));
      float gFar = smoothstep(7.5, 13., abs(vWp.z + 2.25)) * (1. - smoothstep(-14., -9., vWp.z) * smoothstep(-22., -16., -abs(vWp.x + 9.5) )); float gPat = smoothstep(.56, .66, gf(vWp.xz * .13 + 2.4)) * smoothstep(8.5, 12.5, abs(vWp.z + 2.25)) * step(vWp.x, 8.) ; grass = max(grass, gPat * .92);
      float rut = (1. - smoothstep(.0, .22, abs(abs(vWp.z - 9.2 - sin(vWp.x * .07) * .8) - .72))) * smoothstep(60., 40., abs(vWp.x + 10.)) * (1. - grass);`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(.82, 1.18, big); diffuseColor.rgb *= mix(1., .55, wet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .012, .016), pud * .9); { vec3 gc = mix(vec3(.050, .092, .024), vec3(.118, .158, .042), gf(vWp.xz * .31)) * (.72 + .56 * gf(vWp.xz * 2.3)); diffuseColor.rgb = mix(diffuseColor.rgb, gc, grass); diffuseColor.rgb *= 1. - rut * .38; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .32, wet * .7); roughnessFactor = mix(roughnessFactor, .02, pud);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, pud));'); };
  return m; }

// ── ballast: cellular stone texture (colour from the palette per cell, rounded height profile) ──
function ballastMat() { const pal = L.PAL.ballast.map(rgb), N = 64, t = M.bake(1024, (u, v) => { const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ((xi + i) % N + N) % N, cy = ((yi + j) % N + N) % N, px = xi + i + .15 + .7 * M.hash2(cx, cy), py = yi + j + .15 + .7 * M.hash2(cx + 31, cy + 17), d = Math.hypot(x - px, y - py);
      if (d < d1) { d2 = d1; d1 = d; id = M.hash2(cx + 5, cy + 9); } else if (d < d2) d2 = d; }
    const edge = sst(0, .22, d2 - d1), tone = .78 + .4 * M.hash2(id * 91, id * 37), c = mul(pal[Math.floor(id * pal.length) % pal.length], tone * (.62 + .38 * edge) * (.9 + .2 * vnoise(x * 3, y * 3)));
    return [c[0], c[1], c[2], edge * (1 - d1 * .6), .9]; }, { strength: 5, rough: true });
  for (const k of ['map', 'normalMap', 'roughnessMap']) t[k].repeat.set(1 / 2.2, 1 / 2.2);
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: .8 }); }

export async function build(ctx, o = {}) {
  const g = new THREE.Group(); g.name = 'yard'; ctx.scene.add(g);
  const X0 = o.x0 ?? -170, X1 = 150, TZ = L.TRACK_Z, BED = .13, TIE_TOP = .16, RT = L.RAIL_TOP;

  // ── depot plane ──
  const gm = groundMat(), ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), gm);
  { const p = ground.geometry.attributes.position, uvA = ground.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uvA.setXY(i, p.getX(i), p.getZ(i)); }
  ground.receiveShadow = true; g.add(ground);

  // ── ballast bed under both tracks: a trapezoid along X ──
  const zA = TZ[0] + 2.35, zB = TZ[0] + 1.65, zC = TZ[1] - 1.65, zD = TZ[1] - 2.35, prof = [[zA, .004], [zB, BED], [zC, BED], [zD, .004]], bp = [], bu = [], bi = [];
  for (const x of [X0, X1]) for (const [z, y] of prof) { bp.push(x, y, z); bu.push(x, z); }
  for (let k = 0; k < 3; k++) bi.push(k, k + 4, k + 1, k + 1, k + 4, k + 5);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setIndex(bi); bg.computeVertexNormals();
  const bm = ballastMat(), bed = new THREE.Mesh(bg, bm); bed.receiveShadow = true; g.add(bed);

  // ── individual ballast stones near the camera (denser where the shot sees them up close) ──
  { const R = rng(71), pal = L.PAL.ballast.map(C), pts = [], area = (x0, x1, den) => { const n = Math.round((x1 - x0) * (zA - zD) * den); for (let i = 0; i < n; i++) pts.push([x0 + R() * (x1 - x0), zD + R() * (zA - zD)]); };
    area(2, 15, 430); area(-8, 2, 170); area(-24, -8, 60); area(15, 26, 60);
    const sg = new THREE.IcosahedronGeometry(1, 1); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const k = .82 + .36 * M.hash2(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50 + p.getZ(i) * 91)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } }
    const sgm = (await import('three/addons/utils/BufferGeometryUtils.js')).mergeVertices(sg.deleteAttribute('uv').deleteAttribute('normal'), 1e-3); sgm.computeVertexNormals();
    const sm = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0, envMapIntensity: .9 }), st = new THREE.InstancedMesh(sgm, sm, pts.length), d = new THREE.Object3D(), col = new THREE.Color();
    pts.forEach(([x, z], i) => { const s = .013 + R() * R() * .024, y = z > zB ? BED * (zA - z) / (zA - zB) : z < zC ? BED * (z - zD) / (zC - zD) : BED;
      d.position.set(x, y + s * .3, z); d.rotation.set(R() * 6.3, R() * 6.3, R() * 6.3); d.scale.set(s * (1 + R() * .6), s * (.55 + R() * .4), s * (1 + R() * .5)); d.updateMatrix(); st.setMatrixAt(i, d.matrix);
      col.copy(pal[Math.floor(R() * pal.length)]).multiplyScalar(.75 + R() * .5); st.setColorAt(i, col); });
    st.castShadow = true; st.receiveShadow = true; st.instanceMatrix.needsUpdate = true; g.add(st);
    // scattered pebbles and lumps on the cinders around the track (look target: the ground is not smooth)
    const lp = [], R2 = rng(88); for (let i = 0; i < 9000; i++) { const x = -14 + R2() * 32, z = (R2() < .8 ? zA + R2() * R2() * 11 : zD - R2() * R2() * 8); lp.push([x, z]); }
    const lo = new THREE.InstancedMesh(sgm, sm, lp.length); lp.forEach(([x, z], i) => { const s = .012 + R2() * R2() * .05; d.position.set(x, s * .25, z); d.rotation.set(R2() * 6.3, R2() * 6.3, R2() * 6.3); d.scale.set(s * (1 + R2() * .8), s * (.5 + R2() * .4), s * (1 + R2() * .6)); d.updateMatrix(); lo.setMatrixAt(i, d.matrix);
      col.copy(pal[Math.floor(R2() * pal.length)]).multiplyScalar(.45 + R2() * .5); lo.setColorAt(i, col); }); lo.castShadow = true; lo.receiveShadow = true; g.add(lo); }

  // ── sleepers ──
  { const tg = G.boxUV(G.rbox(.235, .20, 2.6, .018, 1)), tm = M.wood({ col: '#6a503a', boards: 1, tile: 1, worn: .35, seed: 3, gap: .002 }), n = Math.floor((X1 - X0) / .6), ties = new THREE.InstancedMesh(tg, tm, n * TZ.length), d = new THREE.Object3D(), R = rng(5), col = new THREE.Color(); let k = 0;
    for (const tz of TZ) for (let i = 0; i < n; i++) { d.position.set(X0 + i * .6 + (R() - .5) * .03, TIE_TOP - .10, tz + (R() - .5) * .06); d.rotation.set(0, (R() - .5) * .03, 0); d.updateMatrix(); ties.setMatrixAt(k, d.matrix);
      col.setScalar(.72 + R() * .5); ties.setColorAt(k, col); k++; }
    ties.castShadow = true; ties.receiveShadow = true; g.add(ties); }

  // ── rails: flat-bottom (Vignoles) profile extruded along X; rusty sides, polished head ──
  { const sh = new THREE.Shape(), hw = .036, bw = .07, web = .009, H = RT - TIE_TOP;                      // profile in the (z, y) plane around the rail axis
    sh.moveTo(-bw, 0); sh.lineTo(bw, 0); sh.lineTo(bw, .012); sh.lineTo(web, .03); sh.lineTo(web, H - .04); sh.lineTo(hw, H - .028); sh.lineTo(hw, H - .004); sh.lineTo(hw - .006, H); sh.lineTo(-hw + .006, H); sh.lineTo(-hw, H - .004);
    sh.lineTo(-hw, H - .028); sh.lineTo(-web, H - .04); sh.lineTo(-web, .03); sh.lineTo(-bw, .012); sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: X1 - X0, bevelEnabled: false, steps: 1 }); rg.rotateY(Math.PI / 2); rg.translate(X0, TIE_TOP, 0);
    const rm = new THREE.MeshStandardMaterial({ color: C('#4a3024'), roughness: .62, metalness: .65, envMapIntensity: .9 }), top = new THREE.BoxGeometry(X1 - X0, .003, .05), tm = M.steel(.16);
    for (const tz of TZ) for (const s of [-1, 1]) { const z = tz + s * (L.GAUGE / 2 + .036), r = new THREE.Mesh(rg, rm); r.position.z = z; r.castShadow = true; r.receiveShadow = true; g.add(r);
      const t = new THREE.Mesh(top, tm); t.position.set((X0 + X1) / 2, RT + .0012, z); t.receiveShadow = true; g.add(t); }
    // tie plates and spikes near the camera
    const pg = new THREE.BoxGeometry(.19, .014, .26), pm = M.iron(.6), n = Math.floor(50 / .6), pl = new THREE.InstancedMesh(pg, pm, n * 4), d = new THREE.Object3D(); let k = 0;
    for (const tz of TZ) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { d.position.set(-20 + i * .6, TIE_TOP + .007, tz + s * (L.GAUGE / 2 + .036)); d.updateMatrix(); pl.setMatrixAt(k++, d.matrix); }
    pl.castShadow = true; pl.receiveShadow = true; g.add(pl); }

  // ── hill behind the depot ──
  const hill = new THREE.Group(); g.add(hill);
  { const NU = 150, NV = 170, U0 = 84, U1 = 520, V0 = -330, V1 = 330, pos = [], colr = [], idx = [], cA = C('#3f5a2a'), cB = C('#6a7f3a'), cC = C('#59503a'), c = new THREE.Color();
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = U0 + (U1 - U0) * Math.pow(i / NU, 1.5), v = V0 + (V1 - V0) * j / NV, [x, z] = at(u, v), y = hillH(x, z) - sst(94, 86, u) * .5;
      pos.push(x, y, z); const n = fbm(u * .03, v * .03 + 4); c.copy(cA).lerp(cB, sst(.35, .7, n)).lerp(cC, sst(104, 90, u) * .2); colr.push(c.r, c.g, c.b); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, d = a + NU + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); hg.setIndex(idx); hg.computeVertexNormals();
    const hm = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, envMapIntensity: .6 })); hm.receiveShadow = true; hill.add(hm); }

  // ── forest: crowns as lumpy spheres (instanced), conifers as cones; backlight lights up the crown edges ──
  const uSunV = { value: new THREE.Vector3() }, uSunC = { value: new THREE.Color(1, .78, .52) };
  const leafMat = (flat = false) => { const m = new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, envMapIntensity: .55 });
    m.onBeforeCompile = s => { s.uniforms.uSunV = uSunV; s.uniforms.uSunC = uSunC;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vLp; uniform vec3 uSunV, uSunC;
        float lh(vec3 p){ p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float ln(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(lh(i), lh(i + vec3(1, 0, 0)), f.x), mix(lh(i + vec3(0, 1, 0)), lh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(lh(i + vec3(0, 0, 1)), lh(i + vec3(1, 0, 1)), f.x), mix(lh(i + vec3(0, 1, 1)), lh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float rimF = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition))); if (rimF > .50 + (ln(vLp * 7. + 3.) - .5) * 1.1 + (ln(vLp * 19.) - .5) * .5) discard; }   // the crown edge is not a smooth sphere: noise cuts it into tufts of leaves
        { vec3 q = vLp * 11.; vec3 nz = vec3(ln(q), ln(q + 17.3), ln(q + 41.7)) - .5; normal = normalize(normal + nz * 1.1); float cl = ln(vLp * 4.1 + 5.) * .55 + ln(vLp * 13. + 2.) * .45; diffuseColor.rgb *= mix(.42, 1.25, cl) * mix(.22, 1.1, smoothstep(-.8, .6, vLp.y)); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 Vv = normalize(vViewPosition); float back = pow(max(dot(-Vv, normalize(uSunV)), 0.), 3.), rim = pow(1. - max(dot(normal, Vv), 0.), 1.6);
          totalEmissiveRadiance += diffuseColor.rgb * uSunC * back * (.04 + rim * .7); }`); };
    return m; };
  { const R = rng(1905), lump = d => { const ge = new THREE.IcosahedronGeometry(1, d), p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 1.7 + 5, y * 1.7 + z * 1.3 + 2, 3) - .5) * .7; p.setXYZ(i, x * k, y * k * (y < 0 ? .7 : 1), z * k); } ge.computeVertexNormals(); return ge; };
    const near = [], far = [], firs = [], trunks = [], pal = ['#41582b', '#374e29', '#4c6430', '#2f4426', '#465c2a', '#586c34'].map(C), fpal = ['#213d33', '#1c352c', '#284538'].map(C);
    for (let u = 95; u < 470;) { const sp = 3.5 + (u - 95) * .02, vm = (u - CAM_U) * .5 + 34; for (let v = -vm; v < vm; v += sp) { const uu = u + (R() - .5) * sp, vv = v + (R() - .5) * sp, [x, z] = at(uu, vv);
        if (R() < .06 || (Math.abs(vv - 13 - (uu - 95) * .21) < 4.2 && uu < 420)) continue;                                   // gaps + the cutting of the track up the slope (on the right)
        const y = hillH(x, z), fir = R() < .22, s = (fir ? 1 : 1) * (.8 + R() * .55), rec = { x, y, z, s, c: (fir ? fpal : pal)[Math.floor(R() * (fir ? 3 : 6))].clone().multiplyScalar(.8 + R() * .45), r: R() * 6.3, k: R() };
        if (fir) firs.push(rec); else (uu < 170 ? near : far).push(rec); if (uu < 135) trunks.push(rec); }
      u += sp * .86; }
    // foot of the hill: bushes and low trees between the depot and the forest (they soften the line between background and ground), with their own generator so the forest does not change
    { const R2 = rng(77); for (let u = 62; u < 95; u += 2.6) for (let v = -80; v < 80; v += 2.9) { if (R2() < .5) continue; const uu = u + (R2() - .5) * 2.6, vv = v + (R2() - .5) * 2.9, [x, z] = at(uu, vv); if (Math.hypot(x + 53, z + 2.25) < 14 || Math.abs(vv - 13 - (uu - 95) * .21) < 3.2) continue;
        const bush = R2() < .62 || uu < 68, s = bush ? .24 + R2() * .26 : .5 + R2() * .32, fir = !bush && R2() < .2, rec = { x, y: hillH(x, z), z, s, c: (fir ? fpal : pal)[Math.floor(R2() * (fir ? 3 : 6))].clone().multiplyScalar(.85 + R2() * .4), r: R2() * 6.3, k: R2() };
        if (fir) firs.push(rec); else near.push(rec); if (!bush) trunks.push(rec); } }
    const inst = (geo, mat, list, fn) => { const m = new THREE.InstancedMesh(geo, mat, list.length * (fn.n || 1)), d = new THREE.Object3D(); let k = 0;
      for (const t of list) for (let j = 0; j < (fn.n || 1); j++) { fn(t, j, d); d.updateMatrix(); m.setMatrixAt(k, d.matrix); m.setColorAt(k, j ? t.c.clone().multiplyScalar(.9 + t.k * .25) : t.c); k++; }
      m.castShadow = true; m.receiveShadow = true; m.onBeforeRender = (r, s, cam) => { uSunV.value.copy(ctx.sunDir).transformDirection(cam.matrixWorldInverse); uSunC.value.copy(ctx.sun.color); }; hill.add(m); return m; };
    const crown = (t, j, d) => { const rx = (j ? 1.15 + .25 * ((j * 7 + t.k * 10) % 1) : 1.75) * t.s, ry = rx * (1.05 + .35 * t.k), a = t.r + j * 1.55, o = j ? (1.25 + .4 * ((j * 3 + t.k * 5) % 1)) * t.s : 0;
      d.position.set(t.x + Math.cos(a) * o, t.y + 5.0 * t.s + (j ? [0, -.9, .5, -.3, 1.0][j] * t.s : 1.3 * t.s), t.z + Math.sin(a) * o); d.rotation.set(t.k, t.r + j * 2.1, 0); d.scale.set(rx, ry, rx * (.85 + t.k * .3)); }; crown.n = 5;
    inst(lump(2), leafMat(), near, crown).castShadow = false; inst(lump(1), leafMat(), far, crown).castShadow = false;
    const cone = new THREE.LatheGeometry([[.02, .5], [.30, .22], [.14, .22], [.52, -.06], [.26, -.06], [.78, -.36], [.34, -.36], [1.0, -.5], [.02, -.5]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 10);   // profile walks UP the outside (outward faces) cone.computeVertexNormals();
    inst(cone, leafMat(), firs, (t, j, d) => { const h = 11 * t.s; d.position.set(t.x, t.y + h * .5 + 1.2, t.z); d.rotation.set(0, t.r, 0); d.scale.set(2.0 * t.s, h, 2.0 * t.s); });
    const tk = new THREE.CylinderGeometry(.16, .26, 1, 7), tmat = M.matte('#3b2d24', .9);
    inst(tk, tmat, trunks, (t, j, d) => { const h = 4.6 * t.s; d.position.set(t.x, t.y + h * .5, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); }).onBeforeRender = () => {}; }

  // ── log fence on the border between the depot and the meadow (u = 60.5): posts and two rails ──
  { const R = rng(31), pm = M.wood({ col: '#7d6a55', boards: 1, tile: 1.2, worn: .7, seed: 9 }), posts = [], rails = [], th = Math.atan2(.928, .373), n = 56;
    for (let i = 0; i < n; i++) { const v = -74 + i * 2.5, [x, z] = at(60.5 + Math.sin(i * .37) * .5, v); if (Math.hypot(x + 53, z + 2.25) < 11) continue; posts.push([x, z, 1.0 + R() * .12, (R() - .5) * .08]); if (i < n - 1) rails.push([...at(60.5 + (Math.sin(i * .37) + Math.sin((i + 1) * .37)) * .25, v + 1.25), (R() - .5) * .04]); }
    const pi = new THREE.InstancedMesh(new THREE.CylinderGeometry(.065, .08, 1, 7), pm, posts.length), ri = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .045, 2.62, 6).rotateZ(Math.PI / 2), pm, rails.length * 2), d = new THREE.Object3D();
    posts.forEach(([x, z, h, a], i) => { d.position.set(x, h / 2, z); d.rotation.set(a, 0, a); d.scale.set(1, h, 1); d.updateMatrix(); pi.setMatrixAt(i, d.matrix); });
    rails.forEach(([x, z, a], i) => { for (let j = 0; j < 2; j++) { d.position.set(x, .42 + j * .4, z); d.rotation.set(0, th, a); d.scale.set(1, 1, 1); d.updateMatrix(); ri.setMatrixAt(i * 2 + j, d.matrix); } });
    for (const m of [pi, ri]) { m.castShadow = true; m.receiveShadow = true; g.add(m); } }

  // ── track up the hill in a cutting (look target: a double track climbing up to the right): ballast strip + four rails ──
  { const N = 80, path = i => { const u = 96 + (430 - 96) * i / N, v = 13 + (u - 95) * .21, dl = Math.hypot(1, .21); return { u, v, nu: -.21 / dl, nv: 1 / dl }; };
    const ribbon = (off, hw, lift, mat) => { const pos = [], uvs = [], idx = []; for (let i = 0; i <= N; i++) { const q = path(i), y = hillH(...at(q.u, q.v)) + lift;
        for (const sgn of [-1, 1]) { const [x, z] = at(q.u + q.nu * (off + hw * sgn), q.v + q.nv * (off + hw * sgn)); pos.push(x, y, z); uvs.push(off + hw * sgn, q.u); } if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); ge.setIndex(idx); ge.computeVertexNormals();
      const m = new THREE.Mesh(ge, mat); m.receiveShadow = true; hill.add(m); return m; };
    const bedM = bm.clone(); bedM.color = new THREE.Color(1.35, 1.3, 1.32); bedM.side = THREE.DoubleSide; ribbon(0, 3.3, .9, bedM);
    const railM = new THREE.MeshStandardMaterial({ color: C('#4a3a34'), roughness: .5, metalness: .6, side: THREE.DoubleSide }); for (const c of [-1.55, 1.55]) for (const r of [-.6, .6]) ribbon(c + r, .09, 1.02, railM);
    const tieM = new THREE.MeshStandardMaterial({ color: C('#5a493c'), roughness: 1, side: THREE.DoubleSide }); for (const c of [-1.55, 1.55]) ribbon(c, .95, .95, tieM).material.opacity = 1; }
  return { group: g, hill, hillH, FWD, RGT, uv, at, place };
}

// demo: ?m=sets/yard = the empty depot from the main camera (no locomotive, no buildings)
export async function demo(ctx) { ctx.setState('yard', false, true); const sky = await (await import('../world/sky_simple.js')).build(ctx, { state: 'gold' }); sky.bake('yard'); ctx.setState('yard', false, true); await build(ctx);
  const v = [[L.CAM0.pos, L.CAM0.look, L.CAM0.fov], [[6, 1.1, 3.2], [1.5, .4, 0], 40]];
  return { dur: 2, update(t) { const c = v[Math.min(1, Math.floor(t + 1e-6))]; ctx.setCam(...c); ctx.setFocus(13, { max: 0 }); } }; }
